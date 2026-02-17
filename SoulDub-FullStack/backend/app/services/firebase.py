
import firebase_admin
from firebase_admin import credentials, firestore, storage, auth
from app.config import settings
import logging



logger = logging.getLogger(__name__)

def initialize_firebase():
    """Initialize Firebase Admin SDK."""
    try:
        try:
            firebase_admin.get_app()
        except ValueError:
            # Not initialized
            # Use Application Default Credentials (ADC)
            # This works automatically on Cloud Run and Google Cloud envs
            # For local dev, user needs to run `gcloud auth application-default login`
            cred = credentials.ApplicationDefault()
            try:
                firebase_admin.initialize_app(cred, {
                    'projectId': settings.google_cloud_project,
                    'storageBucket': settings.firebase_storage_bucket
                })
                logger.info("Firebase Admin SDK initialized successfully.")
            except ValueError:
                logger.warning("Firebase app already initialized (race condition ignored).")
    except Exception as e:
        logger.error(f"Failed to initialize Firebase: {e}")
        # Dont raise here, let the app fail gracefully if possible or retry
        # But actually, without DB, backend is useless.
        raise e

# Initialize on module import to ensure it's ready for other modules
initialize_firebase()

def get_firestore_client():
    """Get Firestore client."""
    return firestore.client()

def get_storage_bucket():
    """Get Storage bucket."""
    return storage.bucket()
