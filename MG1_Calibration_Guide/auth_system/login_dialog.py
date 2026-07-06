from PyQt5.QtWidgets import (
    QDialog, QVBoxLayout, QFormLayout, QLineEdit, QPushButton,
    QLabel, QHBoxLayout, QMessageBox
)
from PyQt5.QtCore import Qt


class LoginDialog(QDialog):
    def __init__(self, db, parent=None):
        super().__init__(parent)
        self.db = db
        self._user = None
        self.setWindowTitle("Login")
        self.setFixedSize(360, 220)
        self.setModal(True)
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)

        title = QLabel("MG1 Calibration Guide — Login")
        title.setAlignment(Qt.AlignCenter)
        title.setStyleSheet("font-size: 14px; font-weight: bold;")
        layout.addWidget(title)

        form = QFormLayout()
        self.username_edit = QLineEdit()
        self.username_edit.setPlaceholderText("Enter username")
        form.addRow("Username:", self.username_edit)

        self.password_edit = QLineEdit()
        self.password_edit.setPlaceholderText("Enter password")
        self.password_edit.setEchoMode(QLineEdit.Password)
        form.addRow("Password:", self.password_edit)
        layout.addLayout(form)

        btn_layout = QHBoxLayout()
        self.login_btn = QPushButton("Login")
        self.login_btn.clicked.connect(self._do_login)
        self.register_btn = QPushButton("Register")
        self.register_btn.clicked.connect(self._open_register)
        self.cancel_btn = QPushButton("Cancel")
        self.cancel_btn.clicked.connect(self.reject)
        btn_layout.addWidget(self.login_btn)
        btn_layout.addWidget(self.register_btn)
        btn_layout.addWidget(self.cancel_btn)
        layout.addLayout(btn_layout)

        self.password_edit.returnPressed.connect(self._do_login)
        self.username_edit.returnPressed.connect(lambda: self.password_edit.setFocus())

    def _do_login(self):
        username = self.username_edit.text().strip()
        password = self.password_edit.text()
        if not username or not password:
            QMessageBox.warning(self, "Input Error", "Please enter username and password.")
            return
        result = self.db.login(username, password)
        if result is None:
            QMessageBox.critical(self, "Login Failed", "Invalid username or password.")
            return
        if "error" in result:
            err = result["error"]
            if err == "pending":
                QMessageBox.information(
                    self, "Account Pending",
                    "Your account has not been approved yet.\n\n"
                    "An administrator must approve your account before you can log in."
                )
            elif err == "disabled":
                QMessageBox.warning(
                    self, "Account Disabled",
                    "Your account has been disabled.\nContact an administrator."
                )
            else:
                QMessageBox.warning(
                    self, "Login Failed",
                    f"Login denied. Account status: {err}\nContact an administrator."
                )
            return
        self._user = result
        self.accept()

    def _open_register(self):
        from .register_dialog import RegisterDialog
        dlg = RegisterDialog(self.db, self)
        if dlg.exec_() == QDialog.Accepted:
            self.username_edit.setText(dlg.username())

    @property
    def user(self):
        return self._user
