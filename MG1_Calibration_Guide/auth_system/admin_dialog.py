from PyQt5.QtWidgets import (
    QDialog, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QHeaderView, QMessageBox,
    QGroupBox, QApplication, QInputDialog, QLineEdit
)
from PyQt5.QtCore import Qt


class AdminDialog(QDialog):
    def __init__(self, db, parent=None):
        super().__init__(parent)
        self.db = db
        self.setWindowTitle("User Management — Admin Panel")
        self.resize(650, 450)
        self.setModal(True)
        self._build_ui()
        self._refresh()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(10)

        # Pending section
        pending_group = QGroupBox("Pending Approval")
        pending_layout = QVBoxLayout(pending_group)

        self.pending_table = QTableWidget()
        self.pending_table.setColumnCount(4)
        self.pending_table.setHorizontalHeaderLabels(["ID", "Username", "Display Name", "Registered"])
        self.pending_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.pending_table.setSelectionBehavior(QTableWidget.SelectRows)
        self.pending_table.setEditTriggers(QTableWidget.NoEditTriggers)
        pending_layout.addWidget(self.pending_table)

        pending_btn_layout = QHBoxLayout()
        self.approve_btn = QPushButton("Approve Selected")
        self.approve_btn.clicked.connect(self._approve_selected)
        self.reject_btn = QPushButton("Reject Selected")
        self.reject_btn.clicked.connect(self._reject_selected)
        pending_btn_layout.addWidget(self.approve_btn)
        pending_btn_layout.addWidget(self.reject_btn)
        pending_btn_layout.addStretch()
        pending_layout.addLayout(pending_btn_layout)

        layout.addWidget(pending_group)

        # All users section
        all_group = QGroupBox("All Users")
        all_layout = QVBoxLayout(all_group)

        self.all_table = QTableWidget()
        self.all_table.setColumnCount(5)
        self.all_table.setHorizontalHeaderLabels(["ID", "Username", "Role", "Status", "Last Login"])
        self.all_table.horizontalHeader().setSectionResizeMode(QHeaderView.Stretch)
        self.all_table.setSelectionBehavior(QTableWidget.SelectRows)
        self.all_table.setEditTriggers(QTableWidget.NoEditTriggers)
        all_layout.addWidget(self.all_table)

        all_btn_layout = QHBoxLayout()
        self.disable_btn = QPushButton("Disable Selected")
        self.disable_btn.clicked.connect(self._disable_selected)
        self.enable_btn = QPushButton("Enable Selected")
        self.enable_btn.clicked.connect(self._enable_selected)
        self.reset_pass_btn = QPushButton("Reset Password")
        self.reset_pass_btn.clicked.connect(self._reset_selected_password)
        refresh_btn = QPushButton("Refresh")
        refresh_btn.clicked.connect(self._refresh)
        all_btn_layout.addWidget(self.disable_btn)
        all_btn_layout.addWidget(self.enable_btn)
        all_btn_layout.addWidget(self.reset_pass_btn)
        all_btn_layout.addStretch()
        all_btn_layout.addWidget(refresh_btn)
        all_layout.addLayout(all_btn_layout)

        layout.addWidget(all_group)

        # Close
        close_layout = QHBoxLayout()
        close_layout.addStretch()
        close_btn = QPushButton("Close")
        close_btn.clicked.connect(self.accept)
        close_layout.addWidget(close_btn)
        layout.addLayout(close_layout)

    def _refresh(self):
        self._refresh_pending()
        self._refresh_all()

    def _refresh_pending(self):
        pending = self.db.pending_users()
        self.pending_table.setRowCount(len(pending))
        for i, u in enumerate(pending):
            self.pending_table.setItem(i, 0, QTableWidgetItem(str(u["id"])))
            self.pending_table.setItem(i, 1, QTableWidgetItem(u["username"]))
            self.pending_table.setItem(i, 2, QTableWidgetItem(u["display_name"]))
            self.pending_table.setItem(i, 3, QTableWidgetItem(u["created_at"]))
        self.approve_btn.setEnabled(len(pending) > 0)
        self.reject_btn.setEnabled(len(pending) > 0)
        if not pending:
            self.pending_table.setRowCount(1)
            self.pending_table.setItem(0, 0, QTableWidgetItem("—"))
            self.pending_table.setItem(0, 1, QTableWidgetItem("No pending users"))

    def _refresh_all(self):
        users = self.db.all_users()
        self.all_table.setRowCount(len(users))
        for i, u in enumerate(users):
            self.all_table.setItem(i, 0, QTableWidgetItem(str(u["id"])))
            self.all_table.setItem(i, 1, QTableWidgetItem(u["username"]))
            self.all_table.setItem(i, 2, QTableWidgetItem(u["role"]))
            self.all_table.setItem(i, 3, QTableWidgetItem(u["status"]))
            self.all_table.setItem(i, 4, QTableWidgetItem(u["last_login"] or "Never"))

    def _selected_user_id(self, table) -> int | None:
        rows = table.selectionModel().selectedRows()
        if not rows:
            QMessageBox.information(self, "Select", "Select a user first.")
            return None
        item = table.item(rows[0].row(), 0)
        return int(item.text()) if item and item.text().isdigit() else None

    def _approve_selected(self):
        uid = self._selected_user_id(self.pending_table)
        if uid is None:
            return
        if self.db.approve_user(uid):
            QMessageBox.information(self, "Approved", "User approved successfully.")
            self._refresh()
        else:
            QMessageBox.warning(self, "Error", "Could not approve user.")

    def _reject_selected(self):
        uid = self._selected_user_id(self.pending_table)
        if uid is None:
            return
        reply = QMessageBox.question(self, "Confirm", "Delete this pending user?", QMessageBox.Yes | QMessageBox.No)
        if reply != QMessageBox.Yes:
            return
        if self.db.reject_user(uid):
            QMessageBox.information(self, "Rejected", "User deleted.")
            self._refresh()

    def _disable_selected(self):
        uid = self._selected_user_id(self.all_table)
        if uid is None:
            return
        if self.db.set_user_status(uid, "disabled"):
            QMessageBox.information(self, "Disabled", "User disabled. They cannot log in.")
            self._refresh()

    def _enable_selected(self):
        uid = self._selected_user_id(self.all_table)
        if uid is None:
            return
        if self.db.set_user_status(uid, "active"):
            QMessageBox.information(self, "Enabled", "User enabled.")
            self._refresh()

    def _reset_selected_password(self):
        uid = self._selected_user_id(self.all_table)
        if uid is None:
            return

        user_item = self.all_table.item(self.all_table.selectionModel().selectedRows()[0].row(), 1)
        username = user_item.text() if user_item else "selected user"

        new_password, ok = QInputDialog.getText(
            self, "Reset Password",
            f"Enter new password for {username}:",
            QLineEdit.Password
        )
        if not ok or not new_password:
            return

        confirm_password, ok = QInputDialog.getText(
            self, "Confirm Password",
            "Confirm new password:",
            QLineEdit.Password
        )
        if not ok or new_password != confirm_password:
            QMessageBox.warning(self, "Mismatch", "Passwords do not match.")
            return

        if self.db.reset_password_by_id(uid, new_password):
            QMessageBox.information(self, "Password Reset", f"Password for {username} was reset.")
        else:
            QMessageBox.warning(self, "Error", "Could not reset password.")
