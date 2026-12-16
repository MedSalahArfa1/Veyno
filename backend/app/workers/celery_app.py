"""Celery application and periodic beat schedule."""

from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

celery_app = Celery(
    "veyno",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=["app.workers.tasks"],
)

celery_app.conf.update(
    timezone="UTC",
    enable_utc=True,
    beat_schedule={
        "expire-blood-requests-hourly": {
            "task": "app.workers.tasks.expire_requests_task",
            "schedule": crontab(minute=0),
        },
        "notify-restored-eligibility-daily": {
            "task": "app.workers.tasks.notify_restored_eligibility_task",
            "schedule": crontab(hour=8, minute=0),
        },
    },
)
