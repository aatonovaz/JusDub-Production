import os

path = 'backend/app/processor.py'
with open(path, 'r', encoding='utf-8') as f:
    lines = f.readlines()

# Target line content from step 2103, line 1662
# 1662:                     logger.warning(f"Failed to remove temp file {path}: {e}")
target_line_content = 'logger.warning(f"Failed to remove temp file {path}: {e}")'

cutoff_index = -1
for i, line in enumerate(lines):
    # Check if we are in the right area (around line 1662 1-based, so index 1661)
    if 1650 <= i <= 1670:
        if target_line_content in line:
            cutoff_index = i
            print(f"Found cutoff at line {i+1}")
            break

if cutoff_index != -1:
    # Keep up to and including the cutoff line
    new_lines = lines[:cutoff_index+1]
    new_lines.append('\n\n# Global instance\nprocessor = DubbingProcessor()\n')
    
    with open(path, 'w', encoding='utf-8') as f:
        f.writelines(new_lines)
    print("Successfully truncated and fixed processor.py")
else:
    print("Error: Could not find cutoff line")
