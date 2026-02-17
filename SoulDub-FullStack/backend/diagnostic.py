import sys
import os

print("CWD:", os.getcwd())
print("SYS.PATH:", sys.path)

try:
    import app.services.firebase
    print("firebase module location:", app.services.firebase.__file__)
except Exception as e:
    print("Error importing app.services.firebase:", e)

try:
    import firebase_admin
    print("firebase_admin location:", firebase_admin.__file__)
except Exception as e:
    print("Error importing firebase_admin:", e)
