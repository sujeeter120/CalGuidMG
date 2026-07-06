import sys
import os

from PyQt5.QtWidgets import QApplication

from .database import Database
from .login_dialog import LoginDialog
from .guide_window import GuideWindow


class AuthApp(QApplication):
    def __init__(self, argv, db_path=None):
        super().__init__(argv)
        self.setApplicationName("MG1 Calibration Guide")
        self.setApplicationDisplayName("MG1 Calibration Guide")
        self.db = Database(db_path)

        if not self.db.user_exists("admin"):
            self.db.register("admin", "admin123", "Administrator", role="admin", status="active")

    def run(self):
        while True:
            dlg = LoginDialog(self.db)
            if dlg.exec_() != LoginDialog.Accepted:
                break

            user = dlg.user
            if user is None:
                break

            window = GuideWindow(self.db, user)
            window.show()
            self._window = window
            self.exec_()
            continue

        self.db.close()
        self.quit()

    def logout(self):
        self._window.close()
        self.quit()


def main(db_path=None):
    app = AuthApp(sys.argv, db_path=db_path)
    app.run()


if __name__ == "__main__":
    main()
