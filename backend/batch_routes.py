"""
Batch Management API Routes
Allows administrators to create/edit/delete batches by selecting students,
and allows faculty to list batches and view batch rosters for attendance.
"""

from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.database import get_db, engine, Base
from backend.models import Student, Batch, BatchStudent
from backend.auth_security import require_jwt_admin, get_current_user

router = APIRouter(tags=["Batch Management"])


def ensure_batch_schema():
    """Ensure batches, batch_students tables and attendance_sessions.batch_id exist."""
    Base.metadata.create_all(bind=engine, tables=[Batch.__table__, BatchStudent.__table__])
    with engine.begin() as conn:
        result = conn.execute(text("""
            SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE()
              AND TABLE_NAME = 'attendance_sessions'
              AND COLUMN_NAME = 'batch_id'
        """))
        has_col = result.scalar() > 0
        if not has_col:
            conn.execute(text("""
                ALTER TABLE attendance_sessions
                ADD COLUMN batch_id INT NULL AFTER subject_id,
                ADD CONSTRAINT fk_attendance_sessions_batch
                    FOREIGN KEY (batch_id) REFERENCES batches(batch_id)
                    ON DELETE SET NULL
            """))


def _serialize_batch(batch: Batch, student_count: int) -> dict:
    return {
        "batch_id": batch.batch_id,
        "batch_code": batch.batch_code,
        "batch_name": batch.batch_name,
        "description": batch.description or "",
        "is_active": bool(batch.is_active),
        "student_count": student_count,
        "created_at": batch.created_at.isoformat() if batch.created_at else None,
    }


def _serialize_student(s: Student) -> dict:
    return {
        "id": s.student_id,
        "student_id": s.student_id,
        "rollNumber": s.roll_number,
        "roll_number": s.roll_number,
        "name": s.name,
        "department": s.department or "",
        "section": s.section or "",
        "is_active": bool(s.is_active),
        "photoUrl": f"/api/students/{s.student_id}/photo",
        "avatarUrl": f"/student-photos/{s.student_id}.jpg",
    }


# -------------------------------------------------------------
# Request Schemas
# -------------------------------------------------------------
class BatchCreateBody(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    batch_code: str = Field(min_length=1, max_length=40)
    batch_name: str = Field(min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    student_ids: List[str] = Field(default_factory=list)


class BatchUpdateBody(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    batch_code: Optional[str] = Field(default=None, min_length=1, max_length=40)
    batch_name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = Field(default=None, max_length=500)
    is_active: Optional[bool] = None
    student_ids: Optional[List[str]] = None


class BatchStudentsBody(BaseModel):
    student_ids: List[str] = Field(min_length=1)


# -------------------------------------------------------------
# Faculty + Admin Read Endpoints
# -------------------------------------------------------------
@router.get("/api/batches")
def list_active_batches(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    q = db.query(Batch)
    if not include_inactive:
        q = q.filter(Batch.is_active == True)
    batches = q.order_by(Batch.batch_code.asc()).all()

    count_rows = (
        db.query(BatchStudent.batch_id, func.count(BatchStudent.student_id))
        .join(Student, BatchStudent.student_id == Student.student_id)
        .filter(Student.is_active == True)
        .group_by(BatchStudent.batch_id)
        .all()
    )
    counts = {bid: cnt for bid, cnt in count_rows}

    return [_serialize_batch(b, counts.get(b.batch_id, 0)) for b in batches]


@router.get("/api/batches/{batch_id}")
def get_batch_detail(batch_id: int, db: Session = Depends(get_db)):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    students = (
        db.query(Student)
        .join(BatchStudent, BatchStudent.student_id == Student.student_id)
        .filter(BatchStudent.batch_id == batch_id)
        .order_by(Student.roll_number.asc())
        .all()
    )

    return {
        **_serialize_batch(batch, len(students)),
        "student_ids": [s.student_id for s in students],
        "students": [_serialize_student(s) for s in students],
    }


@router.get("/api/batches/{batch_id}/students")
def get_batch_students(batch_id: int, db: Session = Depends(get_db)):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    students = (
        db.query(Student)
        .join(BatchStudent, BatchStudent.student_id == Student.student_id)
        .filter(BatchStudent.batch_id == batch_id, Student.is_active == True)
        .order_by(Student.roll_number.asc())
        .all()
    )
    return [_serialize_student(s) for s in students]


# -------------------------------------------------------------
# Admin Batch Management Endpoints
# -------------------------------------------------------------
@router.get("/api/admin/batches")
def admin_list_batches(
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    batches = db.query(Batch).order_by(Batch.batch_code.asc()).all()
    count_rows = (
        db.query(BatchStudent.batch_id, func.count(BatchStudent.student_id))
        .group_by(BatchStudent.batch_id)
        .all()
    )
    counts = {bid: cnt for bid, cnt in count_rows}
    return [_serialize_batch(b, counts.get(b.batch_id, 0)) for b in batches]


@router.get("/api/admin/batches/{batch_id}")
def admin_get_batch(
    batch_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    return get_batch_detail(batch_id, db)


@router.post("/api/admin/batches", status_code=201)
def admin_create_batch(
    body: BatchCreateBody,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    code = body.batch_code.strip().upper()
    name = body.batch_name.strip()
    if not code or not name:
        raise HTTPException(status_code=422, detail="Batch code and name are required")

    existing = db.query(Batch).filter(func.upper(Batch.batch_code) == code).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Batch code '{code}' already exists")

    batch = Batch(
        batch_code=code,
        batch_name=name,
        description=(body.description or "").strip() or None,
        is_active=True,
    )
    db.add(batch)
    db.flush()

    valid_ids = set()
    if body.student_ids:
        found = db.scalars(
            select(Student.student_id).where(Student.student_id.in_(body.student_ids))
        ).all()
        valid_ids = set(found)
        for sid in valid_ids:
            db.add(BatchStudent(batch_id=batch.batch_id, student_id=sid))

    try:
        db.commit()
        db.refresh(batch)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Failed to create batch due to duplicate entry")

    return {
        "success": True,
        "message": f"Batch '{batch.batch_name}' ({batch.batch_code}) created with {len(valid_ids)} students.",
        "batch": _serialize_batch(batch, len(valid_ids)),
    }


@router.put("/api/admin/batches/{batch_id}")
def admin_update_batch(
    batch_id: int,
    body: BatchUpdateBody,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    if body.batch_code is not None:
        new_code = body.batch_code.strip().upper()
        if new_code != batch.batch_code:
            dup = db.query(Batch).filter(
                func.upper(Batch.batch_code) == new_code,
                Batch.batch_id != batch_id,
            ).first()
            if dup:
                raise HTTPException(status_code=409, detail=f"Batch code '{new_code}' already exists")
            batch.batch_code = new_code

    if body.batch_name is not None:
        batch.batch_name = body.batch_name.strip()
    if body.description is not None:
        batch.description = body.description.strip() or None
    if body.is_active is not None:
        batch.is_active = body.is_active

    if body.student_ids is not None:
        # Replace student membership cleanly
        db.query(BatchStudent).filter(BatchStudent.batch_id == batch_id).delete()
        if body.student_ids:
            found = db.scalars(
                select(Student.student_id).where(Student.student_id.in_(body.student_ids))
            ).all()
            for sid in set(found):
                db.add(BatchStudent(batch_id=batch_id, student_id=sid))

    db.commit()
    db.refresh(batch)

    cnt = db.query(func.count(BatchStudent.id)).filter(BatchStudent.batch_id == batch_id).scalar() or 0
    return {
        "success": True,
        "message": f"Batch '{batch.batch_name}' updated ({cnt} students).",
        "batch": _serialize_batch(batch, cnt),
    }


@router.post("/api/admin/batches/{batch_id}/students")
def admin_add_batch_students(
    batch_id: int,
    body: BatchStudentsBody,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    existing = {
        r[0]
        for r in db.query(BatchStudent.student_id).filter(BatchStudent.batch_id == batch_id).all()
    }
    valid_students = db.scalars(
        select(Student.student_id).where(Student.student_id.in_(body.student_ids))
    ).all()

    added = 0
    for sid in set(valid_students):
        if sid not in existing:
            db.add(BatchStudent(batch_id=batch_id, student_id=sid))
            added += 1

    db.commit()
    total = len(existing) + added
    return {
        "success": True,
        "added": added,
        "student_count": total,
        "message": f"Added {added} student(s) to batch '{batch.batch_code}'.",
    }


@router.delete("/api/admin/batches/{batch_id}/students/{student_id}")
def admin_remove_batch_student(
    batch_id: int,
    student_id: str,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    deleted = (
        db.query(BatchStudent)
        .filter(BatchStudent.batch_id == batch_id, BatchStudent.student_id == student_id)
        .delete()
    )
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Student not in this batch")

    return {"success": True, "message": "Student removed from batch."}


@router.delete("/api/admin/batches/{batch_id}")
def admin_delete_batch(
    batch_id: int,
    db: Session = Depends(get_db),
    _admin=Depends(require_jwt_admin),
):
    batch = db.get(Batch, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    name = batch.batch_name
    code = batch.batch_code
    db.delete(batch)
    db.commit()
    return {"success": True, "message": f"Batch '{name}' ({code}) deleted successfully."}
