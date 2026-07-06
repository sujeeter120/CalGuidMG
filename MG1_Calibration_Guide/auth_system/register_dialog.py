from PyQt5.QtWidgets import (
    QDialog, QVBoxLayout, QFormLayout, QLineEdit, QPushButton,
    QLabel, QHBoxLayout, QMessageBox
)
from PyQt5.QtCore import Qt


class RegisterDialog(QDialog):
    def __init__(self, db, parent=None):
        super().__init__(parent)
        self.db = db
        self._username = ""
        self.setWindowTitle("Register New User")
        self.setFixedSize(380, 260)
        self.setModal(True)
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(10)

        title = QLabel("Create a New Account")
        title.setAlignment(Qt.AlignCenter)
        title.setStyleSheet("font-size: 13px; font-weight: bold;")
        layout.addWidget(title)

        form = QFormLayout()
        self.username_edit = QLineEdit()
        self.username_edit.setPlaceholderText("Choose a username")
        form.addRow("Username:", self.username_edit)

        self.display_edit = QLineEdit()
        self.display_edit.setPlaceholderText("Display name (optional)")
        form.addRow("Display name:", self.display_edit)

        self.password_edit = QLineEdit()
        self.password_edit.setEchoMode(QLineEdit.Password)
        self.password_edit.setPlaceholderText("Password (min 4 chars)")
        form.addRow("Password:", self.password_edit)

        self.confirm_edit = QLineEdit()
        self.confirm_edit.setEchoMode(QLineEdit.Password)
        self.confirm_edit.setPlaceholderText("Confirm password")
        form.addRow("Confirm:", self.confirm_edit)
        layout.addLayout(form)

        btn_layout = QHBoxLayout()
        register_btn = QPushButton("Register")
        register_btn.clicked.connect(self._do_register)
        cancel_btn = QPushButton("Cancel")
        cancel_btn.clicked.connect(self.reject)
        btn_layout.addWidget(register_btn)
        btn_layout.addWidget(cancel_btn)
        layout.addLayout(btn_layout)

        self.confirm_edit.returnPressed.connect(self._do_register)

    def _do_register(self):
        username = self.username_edit.text().strip()
        display = self.display_edit.text().strip()
        password = self.password_edit.text()
        confirm = self.confirm_edit.text()

        if not username:
            QMessageBox.warning(self, "Input Error", "Username is required.")
            return
        if len(password) < 4:
            QMessageBox.warning(self, "Input Error", "Password must be at least 4 characters.")
            return
        if password != confirm:
            QMessageBox.warning(self, "Input Error", "Passwords do not match.")
            return
        if self.db.user_exists(username):
            QMessageBox.critical(self, "Registration Failed", f"Username '{username}' already exists.")
            return

        if self.db.register(username, password, display):
            self._username = username
            QMessageBox.information(self, "Success", f"User '{username}' registered successfully.")
            self.accept()
        else:
            QMessageBox.critical(self, "Error", "Registration failed. Try a different username.")

    def username(self):
        return self._username
