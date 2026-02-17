
from google.cloud import storage
import os
from app.config import settings

def list_blobs():
    try:
        storage_client = storage.Client()
        bucket_name = settings.firebase_storage_bucket
        print(f"Listing blobs in bucket: {bucket_name}")
        
        # Note: settings.firebase_storage_bucket might be just the name or name.appspot.com
        # Using the value directly from config (which we updated to bubbly-lore-480912-s0-jusdub-storage)
        
        bucket = storage_client.bucket(bucket_name)
        blobs = list(bucket.list_blobs(max_results=50))
        
        print(f"Found {len(blobs)} objects (showing first 50):")
        for blob in blobs:
            print(f"- {blob.name} ({blob.size} bytes) [{blob.content_type}]")
            
    except Exception as e:
        print(f"Error listing blobs: {e}")

if __name__ == "__main__":
    list_blobs()
