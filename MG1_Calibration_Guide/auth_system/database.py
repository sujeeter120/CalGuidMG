import sqlite3
import hashlib
import os
import random
import string

DB_PATH = None  # resolved on first Database() init


def _default_db_path() -> str:
    return os.path.join(os.path.dirname(__file__), "users.db")


def _hash_password(password: str, salt: str = None) -> tuple[str, str]:
    if salt is None:
        salt = "".join(random.choices(string.ascii_letters + string.digits, k=16))
    h = hashlib.sha256((salt + password).encode("utf-8")).hexdigest()
    return h, salt


class Database:
    def __init__(self, db_path: str = None):
        self.db_path = db_path or _default_db_path()
        self.conn = sqlite3.connect(self.db_path)
        self._create_tables()

    def _create_tables(self):
        cur = self.conn.cursor()
        cur.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                username    TEXT UNIQUE NOT NULL,
                display_name TEXT NOT NULL DEFAULT '',
                password    TEXT NOT NULL,
                salt        TEXT NOT NULL,
                role        TEXT NOT NULL DEFAULT 'user',
                status      TEXT NOT NULL DEFAULT 'active',
                created_at  TEXT NOT NULL DEFAULT (datetime('now')),
                last_login  TEXT
            )
        """)
        # Migrate old tables that lack 'status' column
        try:
            cur.execute("SELECT status FROM users LIMIT 1")
        except sqlite3.OperationalError:
            cur.execute("ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active'")
        self.conn.commit()

    def register(self, username: str, password: str, display_name: str = "",
                 role: str = "user", status: str = "pending") -> bool:
        if not username.strip() or not password:
            return False
        pwhash, salt = _hash_password(password)
        try:
            cur = self.conn.cursor()
            cur.execute(
                "INSERT INTO users (username, display_name, password, salt, role, status) VALUES (?, ?, ?, ?, ?, ?)",
                (username.strip(), display_name.strip() or username.strip(), pwhash, salt, role, status),
            )
            self.conn.commit()
            return True
        except sqlite3.IntegrityError:
            return False

    def login(self, username: str, password: str) -> dict | None:
        cur = self.conn.cursor()
        cur.execute(
            "SELECT id, username, display_name, password, salt, role, status FROM users WHERE username = ?",
            (username.strip(),),
        )
        row = cur.fetchone()
        if row is None:
            return None
        user_id, uname, display, pwhash, salt, role, status = row
        if status != "active":
            return {"error": "pending" if status == "pending" else "disabled"}
        check_hash, _ = _hash_password(password, salt)
        if check_hash != pwhash:
            return None
        cur.execute("UPDATE users SET last_login = datetime('now') WHERE id = ?", (user_id,))
        self.conn.commit()
        return {"id": user_id, "username": uname, "display_name": display, "role": role}

    def user_exists(self, username: str) -> bool:
        cur = self.conn.cursor()
        cur.execute("SELECT 1 FROM users WHERE username = ?", (username.strip(),))
        return cur.fetchone() is not None

    def pending_users(self) -> list[dict]:
        cur = self.conn.cursor()
        cur.execute(
            "SELECT id, username, display_name, role, created_at FROM users WHERE status = 'pending' ORDER BY created_at"
        )
        rows = cur.fetchall()
        return [{"id": r[0], "username": r[1], "display_name": r[2], "role": r[3], "created_at": r[4]} for r in rows]

    def approve_user(self, user_id: int) -> bool:
        cur = self.conn.cursor()
        cur.execute("UPDATE users SET status = 'active' WHERE id = ? AND status = 'pending'", (user_id,))
        self.conn.commit()
        return cur.rowcount > 0

    def reject_user(self, user_id: int) -> bool:
        cur = self.conn.cursor()
        cur.execute("DELETE FROM users WHERE id = ? AND status = 'pending'", (user_id,))
        self.conn.commit()
        return cur.rowcount > 0

    def set_user_status(self, user_id: int, status: str) -> bool:
        if status not in ("active", "disabled"):
            return False
        cur = self.conn.cursor()
        cur.execute("UPDATE users SET status = ? WHERE id = ?", (status, user_id))
        self.conn.commit()
        return cur.rowcount > 0

    def change_password(self, username: str, old_password: str, new_password: str) -> bool:
        user = self.login(username, old_password)
        if user is None or "error" in user:
            return False
        pwhash, salt = _hash_password(new_password)
        cur = self.conn.cursor()
        cur.execute("UPDATE users SET password = ?, salt = ? WHERE id = ?", (pwhash, salt, user["id"]))
        self.conn.commit()
        return True

    def reset_password_by_id(self, user_id: int, new_password: str) -> bool:
        pwhash, salt = _hash_password(new_password)
        cur = self.conn.cursor()
        cur.execute("UPDATE users SET password = ?, salt = ? WHERE id = ?", (pwhash, salt, user_id))
        self.conn.commit()
        return cur.rowcount > 0

    def all_users(self) -> list[dict]:
        cur = self.conn.cursor()
        cur.execute(
            "SELECT id, username, display_name, role, status, created_at, last_login FROM users ORDER BY id"
        )
        rows = cur.fetchall()
        return [
            {"id": r[0], "username": r[1], "display_name": r[2], "role": r[3],
             "status": r[4], "created_at": r[5], "last_login": r[6]}
            for r in rows
        ]

    def close(self):
        self.conn.close()
