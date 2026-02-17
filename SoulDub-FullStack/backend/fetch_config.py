
import google.auth
from google.auth.transport.requests import Request
import requests
import json

def get_firebase_config(project_id):
    print(f"Fetching Firebase config for project: {project_id}...")
    
    try:
        # Get credentials (ADC)
        credentials, project = google.auth.default(scopes=['https://www.googleapis.com/auth/cloud-platform'])
        credentials.refresh(Request())
        
        headers = {
            'Authorization': f'Bearer {credentials.token}',
            'Content-Type': 'application/json'
        }
        
        # 0. Ensure it is a Firebase Project
        add_firebase_url = f"https://firebase.googleapis.com/v1beta1/projects/{project_id}:addFirebase"
        # We try to add it. If it's already added, it might return 200 or 409 (Already exists).
        # But 404 on listApps suggests it's not added.
        print(f"Ensuring {project_id} is a Firebase project...")
        add_res = requests.post(add_firebase_url, headers=headers, json={})
        if add_res.status_code == 200:
             print("Successfully added Firebase to the project. Waiting a moment...")
             # Wait a bit?
             import time
             time.sleep(5)
        elif add_res.status_code != 409: # 409 means already exists
             print(f"Warning: addFirebase returned {add_res.status_code}: {add_res.text}")

        # 1. List Web Apps
        url = f"https://firebase.googleapis.com/v1beta1/projects/{project_id}/webApps"
        response = requests.get(url, headers=headers)
        
        if response.status_code != 200:
            print(f"Error listing apps: {response.text}")
            return

        data = response.json()
        apps = data.get('apps', [])
        
        if not apps:
            print("No Web Apps found. Creating one...")
            # Create a Web App
            create_url = f"https://firebase.googleapis.com/v1beta1/projects/{project_id}/webApps"
            body = {"displayName": "JusDub Web"}
            create_res = requests.post(create_url, headers=headers, json=body)
            if create_res.status_code == 200: # Actually it returns an Operation
                print("Creation initiated. We need to wait for operation to complete.")
                op_name = create_res.json().get('name')
                print(f"Operation: {op_name}")
                
                # Poll for completion
                import time
                for i in range(10):
                    print(f"Waiting for creation... {i+1}/10")
                    time.sleep(2)
                    # We can't poll operation easily with REST without scope, but let's just list apps again
                    check_res = requests.get(url, headers=headers)
                    check_data = check_res.json()
                    if check_data.get('apps'):
                        apps = check_data['apps']
                        print("App created!")
                        break
                
                if not apps:
                    print("Timed out waiting for app creation. Please run script again.")
                    return
            else:
                print(f"Failed to create app: {create_res.text}")
                return

        # 2. Get Config for the first app
        app_id = apps[0]['appId']
        display_name = apps[0].get('displayName', 'Unknown')
        print(f"Found Web App: {display_name} ({app_id})")
        
        config_url = f"https://firebase.googleapis.com/v1beta1/projects/{project_id}/webApps/{app_id}/config"
        config_res = requests.get(config_url, headers=headers)
        
        if config_res.status_code == 200:
            config = config_res.json()
            print("\n--- FIREBASE CONFIG ---")
            print(json.dumps(config, indent=2))
        else:
            print(f"Error fetching config: {config_res.text}")

    except Exception as e:
        print(f"An error occurred: {e}")

if __name__ == "__main__":
    get_firebase_config("bubbly-lore-480912-s0")
