# MG1 Calibration Guide

Desktop application with local authentication, embedding the complete
61-chapter MG1 Engine Calibration reference guide.

## Quick Start

1. Install dependencies:
   ```
   pip install -r requirements.txt
   ```

2. Launch:
   ```
   python run.py
   ```
   Or double-click `launch.bat`.

3. Login with **admin** / **admin123** on first run.

## Shared Database (Team Use)

Edit `config.json` to point all team members to a shared `users.db` on a
network drive:

```json
{ "db_path": "\\\\server\\share\\mg1\\users.db" }
```

First admin login will create the database at that path.

## Standalone .exe

Run `build_exe.bat` to generate a portable `.exe` via PyInstaller.
Distribute the `dist/` folder — no Python required on target machines.
