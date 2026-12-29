"""
Reset Old Student Data & Enroll B.Tech IV Semester Bootcamp Students from PDF + images/2025.

Modes:
  --reset-and-seed   Purge all old students/attendance/biometrics, parse PDF,
                     insert all 897 students & 10 batches (A1-A5, B1-B5),
                     write students.json & copy resized thumbnails.
  --embeddings       Generate 512-D ArcFace (buffalo_l) embeddings for all
                     students in students.json (resumes from embeddings.npz).
  --all              Run both --reset-and-seed and --embeddings sequentially.
"""

import argparse
import json
import os
import re
import shutil
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np
import pymysql
from dotenv import dotenv_values, load_dotenv
from pypdf import PdfReader

PROJECT_DIR = Path(__file__).resolve().parents[2]
if str(PROJECT_DIR) not in sys.path:
    sys.path.insert(0, str(PROJECT_DIR))

PRIVATE_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "FaceAttendancePrivate"
ENROLLMENT_DIR = PRIVATE_DIR / "enrollment"
STUDENTS_FILE = PRIVATE_DIR / "students.json"
EMBEDDINGS_FILE = PRIVATE_DIR / "embeddings.npz"

PDF_PATH = PROJECT_DIR / "images" / "B.Tech_IV_Semester_Bootcamp_Student_List.pdf"
IMAGES_DIR = PROJECT_DIR / "images" / "2025"
PUBLIC_PHOTOS_DIR = PROJECT_DIR / "frontend" / "public" / "student-photos"
BULK_PHOTOS_DIR = PROJECT_DIR / "bulk_enrollment" / "photos"
YOLO_MODEL_PATH = PROJECT_DIR / "ai" / "weights" / "yolov8n-face.pt"

# Load DB env (project + private fallback)
if (PROJECT_DIR / "database.env").is_file():
    load_dotenv(PROJECT_DIR / "database.env")
if (PRIVATE_DIR / "database.env").is_file():
    for k, v in dotenv_values(PRIVATE_DIR / "database.env").items():
        if v is not None:
            cur = os.getenv(k)
            if not cur or (cur.startswith("your_") and cur.endswith("_here")):
                os.environ[k] = v

DB_HOST = os.getenv("DB_HOST", "127.0.0.1").strip()
DB_USER = os.getenv("DB_USER", "root").strip()
DB_PASSWORD = os.getenv("DB_PASSWORD", "").strip()
DB_NAME = os.getenv("DB_NAME", "face_attendance").strip()
DB_PORT = int(os.getenv("DB_PORT", "3306").strip())


def get_mysql_conn():
    return pymysql.connect(
        host=DB_HOST,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME,
        port=DB_PORT,
        autocommit=False,
        charset="utf8mb4",
    )


def parse_pdf_students():
    if not PDF_PATH.is_file():
        raise FileNotFoundError(f"PDF not found: {PDF_PATH}")
    if not IMAGES_DIR.is_dir():
        raise FileNotFoundError(f"Images directory not found: {IMAGES_DIR}")

    reader = PdfReader(str(PDF_PATH))
    full_text = "\n".join((p.extract_text() or "") for p in reader.pages)

    pattern = re.compile(
        r"(\d+)\s+(25951[aA][0-9a-zA-Z]{4})\s+(.+?)\s+(CSE\s*\(AIML\)|CSE\s*\(DS\)|CSE|IT)\s+([A-Z])\s+(A[1-5]|B[1-5])\b",
        re.S,
    )
    matches = pattern.findall(full_text)

    img_map = {}
    for f in IMAGES_DIR.iterdir():
        if f.is_file() and f.suffix.lower() in {".jpg", ".jpeg", ".png"}:
            img_map[f.stem.upper()] = f

    students = []
    seen_rolls = set()
    for sno, roll_raw, name_raw, branch_raw, section_raw, batch_code in matches:
        roll = roll_raw.strip().upper()
        if roll in seen_rolls:
            continue
        seen_rolls.add(roll)
        name = re.sub(r"\s+", " ", name_raw).strip()
        branch = re.sub(r"\s+", " ", branch_raw).strip()
        section = section_raw.strip().upper()
        batch_code = batch_code.strip().upper()
        photo_path = img_map.get(roll)
        student_id = str(uuid.uuid5(uuid.NAMESPACE_DNS, f"student.2025.{roll}"))

        students.append({
            "s_no": int(sno),
            "student_id": student_id,
            "roll_number": roll,
            "name": name,
            "department": branch,
            "section": section,
            "batch_code": batch_code,
            "photo_path": photo_path,
        })

    students.sort(key=lambda x: x["s_no"])
    return students


def ensure_schema():
    from backend.batch_routes import ensure_batch_schema
    ensure_batch_schema()


def reset_old_student_data():
    print("=" * 70)
    print(" STEP 1: DELETING ALL OLD STUDENT DATA & BIOMETRICS")
    print("=" * 70)

    ensure_schema()

    conn = get_mysql_conn()
    cur = conn.cursor()
    cur.execute("SET FOREIGN_KEY_CHECKS = 0;")

    tables_to_clear = [
        "attendance_audit",
        "attendance",
        "attendance_session_roster",
        "attendance_session_schedule",
        "attendance_sessions",
        "class_student_assignments",
        "enrollments",
        "batch_students",
        "batches",
        "students",
    ]
    for tbl in tables_to_clear:
        cur.execute(f"TRUNCATE TABLE `{tbl}`;")
        print(f"  [CLEARED] MySQL table `{tbl}`")

    cur.execute("SET FOREIGN_KEY_CHECKS = 1;")
    conn.commit()
    conn.close()

    # Clear private biometric storage (preserving database.env & jwt_secret.key)
    PRIVATE_DIR.mkdir(parents=True, exist_ok=True)
    if ENROLLMENT_DIR.exists():
        shutil.rmtree(ENROLLMENT_DIR, ignore_errors=True)
    ENROLLMENT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"  [CLEARED] {ENROLLMENT_DIR}")

    with open(STUDENTS_FILE, "w", encoding="utf-8") as f:
        json.dump([], f, indent=2)

    empty_ids = np.array([], dtype=str)
    empty_embs = np.empty((0, 512), dtype=np.float32)
    np.savez_compressed(EMBEDDINGS_FILE, student_ids=empty_ids, embeddings=empty_embs)
    print("  [RESET]   students.json and embeddings.npz")

    for backup in PRIVATE_DIR.glob("embeddings_backup_*.npz"):
        backup.unlink(missing_ok=True)

    # Clear cached student photos directories
    for photo_dir in (PUBLIC_PHOTOS_DIR, BULK_PHOTOS_DIR):
        if photo_dir.exists():
            shutil.rmtree(photo_dir, ignore_errors=True)
        photo_dir.mkdir(parents=True, exist_ok=True)
        print(f"  [CLEARED] {photo_dir}")


def seed_students_and_batches():
    print("\n" + "=" * 70)
    print(" STEP 2: PARSING PDF & INSERTING STUDENTS + BATCHES INTO MYSQL")
    print("=" * 70)

    students = parse_pdf_students()
    missing_photos = [s["roll_number"] for s in students if s["photo_path"] is None]
    print(f"  Parsed {len(students)} unique students from PDF")
    print(f"  Matched photos: {len(students) - len(missing_photos)} / {len(students)}")
    if missing_photos:
        print(f"  Missing photos ({len(missing_photos)}): {missing_photos[:10]}")

    conn = get_mysql_conn()
    cur = conn.cursor()

    # Fetch existing subjects & class for legacy compatibility
    cur.execute("SELECT subject_id FROM subjects ORDER BY subject_id ASC")
    subject_ids = [r[0] for r in cur.fetchall()]
    cur.execute("SELECT class_id FROM academic_classes ORDER BY class_id ASC LIMIT 1")
    cls_row = cur.fetchone()
    default_class_id = cls_row[0] if cls_row else None

    # Create the 10 batches from the PDF (A1-A5, B1-B5)
    batch_codes = sorted({s["batch_code"] for s in students})
    batch_id_by_code = {}
    now_dt = datetime.now(timezone.utc).replace(tzinfo=None)

    for bcode in batch_codes:
        bname = f"Bootcamp Batch {bcode}"
        desc = f"B.Tech IV Semester Bootcamp on Software Engineering & MERN Stack (Batch {bcode})"
        cur.execute(
            """
            INSERT INTO batches (batch_code, batch_name, description, is_active, created_at)
            VALUES (%s, %s, %s, 1, %s)
            """,
            (bcode, bname, desc, now_dt),
        )
        batch_id_by_code[bcode] = cur.lastrowid
    print(f"  Created {len(batch_codes)} batches: {', '.join(batch_codes)}")

    # Bulk insert students
    student_rows = [
        (s["student_id"], s["roll_number"], s["name"], s["department"], s["section"], 1)
        for s in students
    ]
    cur.executemany(
        """
        INSERT INTO students (student_id, roll_number, name, department, section, is_active)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        student_rows,
    )

    # Link students to their PDF batch in batch_students
    batch_student_rows = [
        (batch_id_by_code[s["batch_code"]], s["student_id"], now_dt)
        for s in students
    ]
    cur.executemany(
        """
        INSERT INTO batch_students (batch_id, student_id, added_at)
        VALUES (%s, %s, %s)
        """,
        batch_student_rows,
    )

    # Legacy enrollments & class_student_assignments
    if subject_ids:
        enr_rows = [(s["student_id"], sid) for s in students for sid in subject_ids]
        cur.executemany(
            "INSERT IGNORE INTO enrollments (student_id, subject_id) VALUES (%s, %s)",
            enr_rows,
        )
    if default_class_id is not None:
        cls_rows = [(default_class_id, s["student_id"], now_dt) for s in students]
        cur.executemany(
            "INSERT IGNORE INTO class_student_assignments (class_id, student_id, assigned_at) VALUES (%s, %s, %s)",
            cls_rows,
        )

    conn.commit()
    conn.close()
    print(f"  Inserted {len(students)} students & {len(batch_student_rows)} batch assignments into MySQL.")

    # Save students.json and thumbnails
    print("  Saving students.json and resized photo thumbnails...")
    json_records = []
    copied = 0
    for s in students:
        sid = s["student_id"]
        roll = s["roll_number"]
        photo_path = s["photo_path"]
        json_records.append({
            "student_id": sid,
            "roll_number": roll,
            "name": s["name"],
            "department": s["department"],
            "section": s["section"],
            "batch_code": s["batch_code"],
            "email": f"{roll.lower()}@students.college.edu",
            "photo_source": str(photo_path) if photo_path else None,
            "enrolled_at": datetime.now(timezone.utc).isoformat(),
        })

        if photo_path and photo_path.is_file():
            img = cv2.imread(str(photo_path))
            if img is not None:
                # Resize for crisp fast UI thumbnails (max 360px wide)
                h, w = img.shape[:2]
                max_w = 360
                if w > max_w:
                    scale = max_w / w
                    thumb = cv2.resize(img, (max_w, int(h * scale)), interpolation=cv2.INTER_AREA)
                else:
                    thumb = img
                cv2.imwrite(str(PUBLIC_PHOTOS_DIR / f"{sid}.jpg"), thumb, [int(cv2.IMWRITE_JPEG_QUALITY), 82])

                # Save enrollment copy (max 800px high for fast reliable recognition/display)
                max_dim = 800
                if max(h, w) > max_dim:
                    scale = max_dim / max(h, w)
                    enroll_img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
                else:
                    enroll_img = img
                stu_dir = ENROLLMENT_DIR / sid
                stu_dir.mkdir(parents=True, exist_ok=True)
                cv2.imwrite(str(stu_dir / "1.jpg"), enroll_img, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
                copied += 1

    with open(STUDENTS_FILE, "w", encoding="utf-8") as f:
        json.dump(json_records, f, indent=2)

    print(f"  Saved {len(json_records)} records to students.json")
    print(f"  Saved {copied} thumbnails & enrollment photos.")


def generate_embeddings():
    print("\n" + "=" * 70)
    print(" STEP 3: GENERATING 512-D ARCFACE (buffalo_l) EMBEDDINGS")
    print("=" * 70)

    if not STUDENTS_FILE.is_file():
        raise FileNotFoundError(f"students.json not found at {STUDENTS_FILE}")

    with open(STUDENTS_FILE, "r", encoding="utf-8") as f:
        students = json.load(f)

    # Load any existing embeddings to support resume
    existing_ids = []
    existing_embs = []
    done_set = set()
    if EMBEDDINGS_FILE.is_file():
        try:
            with np.load(str(EMBEDDINGS_FILE), allow_pickle=False) as data:
                existing_ids = list(data["student_ids"].astype(str))
                existing_embs = list(data["embeddings"].astype(np.float32))
                done_set = set(existing_ids)
        except Exception as e:
            print(f"  Warning reading existing embeddings.npz: {e}")

    pending = [s for s in students if s["student_id"] not in done_set]
    print(f"  Total students: {len(students)} | Already embedded: {len(done_set)} | Pending: {len(pending)}")
    if not pending:
        print("  All embeddings already generated!")
        return

    from insightface.app import FaceAnalysis

    print("  Loading InsightFace buffalo_l (det_size=320x320)...")
    app_fast = FaceAnalysis(
        name="buffalo_l",
        providers=["CPUExecutionProvider"],
        allowed_modules=["detection", "recognition"],
    )
    app_fast.prepare(ctx_id=-1, det_size=(320, 320))
    app_hi = None
    yolo = None

    failed = []
    t_start = time.time()
    processed_now = 0

    for idx, s in enumerate(pending, start=1):
        sid = s["student_id"]
        roll = s["roll_number"]
        name = s["name"]

        # Prefer resized enrollment copy (already max 800px)
        photo_path = ENROLLMENT_DIR / sid / "1.jpg"
        if not photo_path.is_file():
            src = s.get("photo_source")
            photo_path = Path(src) if src else IMAGES_DIR / f"{roll}.jpg"

        if not photo_path.is_file():
            failed.append((roll, name, "Photo file missing"))
            continue

        img = cv2.imread(str(photo_path))
        if img is None:
            failed.append((roll, name, "Could not decode image"))
            continue

        faces = app_fast.get(img)

        # Fallback 1: higher resolution detection
        if not faces:
            if app_hi is None:
                app_hi = FaceAnalysis(
                    name="buffalo_l",
                    providers=["CPUExecutionProvider"],
                    allowed_modules=["detection", "recognition"],
                )
                app_hi.prepare(ctx_id=-1, det_size=(640, 640))
            orig_src = s.get("photo_source")
            hi_img = cv2.imread(orig_src) if (orig_src and Path(orig_src).is_file()) else img
            if hi_img is not None:
                faces = app_hi.get(hi_img)

        # Fallback 2: YOLO crop -> ArcFace
        if not faces and YOLO_MODEL_PATH.is_file():
            try:
                if yolo is None:
                    from ultralytics import YOLO
                    yolo = YOLO(str(YOLO_MODEL_PATH))
                res = yolo.predict(source=img, conf=0.25, imgsz=640, device="cpu", verbose=False)
                if len(res[0].boxes) > 0:
                    b = res[0].boxes[0].xyxy[0].cpu().numpy().astype(int)
                    h, w = img.shape[:2]
                    pad = 25
                    crop = img[max(0, b[1] - pad):min(h, b[3] + pad), max(0, b[0] - pad):min(w, b[2] + pad)]
                    if crop.size > 0:
                        faces = app_fast.get(crop)
                        if not faces and app_hi is not None:
                            faces = app_hi.get(crop)
            except Exception as ex:
                print(f"    YOLO fallback error for {roll}: {ex}")

        if not faces:
            failed.append((roll, name, "No face detected"))
            print(f"  [FAIL] ({len(done_set)+idx}/{len(students)}) {roll} - {name}: No face detected")
            continue

        best_face = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
        emb = best_face.normed_embedding
        if emb is None:
            failed.append((roll, name, "Null embedding"))
            continue

        emb = np.asarray(emb, dtype=np.float32)
        norm = np.linalg.norm(emb)
        if norm > 0:
            emb = emb / norm

        existing_ids.append(sid)
        existing_embs.append(emb)
        processed_now += 1

        # Save checkpoint every 50 embeddings
        if processed_now % 50 == 0 or idx == len(pending):
            np.savez_compressed(
                str(EMBEDDINGS_FILE),
                student_ids=np.array(existing_ids, dtype=str),
                embeddings=np.array(existing_embs, dtype=np.float32),
            )
            elapsed = time.time() - t_start
            rate = processed_now / elapsed if elapsed > 0 else 0
            rem = (len(pending) - idx) / rate if rate > 0 else 0
            print(
                f"  [CHECKPOINT] {len(existing_ids)}/{len(students)} embedded "
                f"| failed={len(failed)} | {rate:.2f} img/s | ETA {rem/60:.1f} min",
                flush=True,
            )

    # Final save
    np.savez_compressed(
        str(EMBEDDINGS_FILE),
        student_ids=np.array(existing_ids, dtype=str),
        embeddings=np.array(existing_embs, dtype=np.float32),
    )

    # Write failure report if any
    report_path = PRIVATE_DIR / "enrollment_failures.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(failed, f, indent=2)

    print("=" * 70)
    print(f" DONE! Total embeddings saved: {len(existing_ids)} / {len(students)}")
    print(f" Failed: {len(failed)} (report: {report_path})")
    if failed:
        for roll, name, reason in failed[:20]:
            print(f"   - {roll} ({name}): {reason}")
    print(f" Elapsed: {(time.time()-t_start)/60:.2f} min")
    print("=" * 70)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reset-and-seed", action="store_true")
    parser.add_argument("--embeddings", action="store_true")
    parser.add_argument("--all", action="store_true")
    args = parser.parse_args()

    if not (args.reset_and_seed or args.embeddings or args.all):
        args.all = True

    if args.reset_and_seed or args.all:
        reset_old_student_data()
        seed_students_and_batches()

    if args.embeddings or args.all:
        generate_embeddings()


if __name__ == "__main__":
    main()
