
from google.cloud import storage
import os

def list_buckets():
    try:
        storage_client = storage.Client()
        buckets = list(storage_client.list_buckets())
        print(f"Found {len(buckets)} buckets:")
        for bucket in buckets:
            print(f"- {bucket.name}")
    except Exception as e:
        print(f"Error listing buckets: {e}")

if __name__ == "__main__":
    list_buckets()
