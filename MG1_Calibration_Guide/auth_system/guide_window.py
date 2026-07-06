import os
from PyQt5.QtWidgets import QMainWindow, QVBoxLayout, QWidget, QPushButton, QMessageBox
from PyQt5.QtCore import QUrl
from PyQt5.QtWebEngineWidgets import QWebEngineView


FRONTEND_DIR = os.path.normpath(
    os.path.join(os.path.dirname(__file__), "..", "mg1_app", "frontend")
)
INDEX_HTML = os.path.join(FRONTEND_DIR, "index.html")


class GuideWindow(QMainWindow):
    def __init__(self, db, user):
        super().__init__()
        self.db = db
        self.user = user
        self.setWindowTitle(f"MG1 Calibration Guide — {user['display_name']}")
        self.resize(1280, 800)

        central = QWidget()
        self.setCentralWidget(central)
        layout = QVBoxLayout(central)
        layout.setContentsMargins(0, 0, 0, 0)

        if not os.path.exists(INDEX_HTML):
            QMessageBox.critical(
                self, "Missing Files",
                f"MG1 frontend not found at:\n{INDEX_HTML}\n\n"
                "Make sure the directory structure is intact:\n"
                "  auth_system/  ← you are here\n"
                "  mg1_app/frontend/index.html  ← needs to exist"
            )
            return

        self.web = QWebEngineView()
        self.web.setUrl(QUrl.fromLocalFile(INDEX_HTML))
        layout.addWidget(self.web)

        if self.user["role"] == "admin":
            self._add_admin_btn()

        self.web.page().loadFinished.connect(self._inject_user)

    def _add_admin_btn(self):
        import auth_system.admin_dialog as ad
        central = self.centralWidget()
        btn = QPushButton("Admin Panel", central)
        btn.setFixedSize(100, 28)
        btn.setStyleSheet(
            "font-size: 11px; border: 1px solid #30363d; "
            "border-radius: 8px; padding: 2px 8px; background: #21262d; "
            "color: #6e7681; position: absolute; top: 10px; right: 230px;"
        )
        btn.move(central.width() - 340, 10)
        btn.raise_()
        btn.clicked.connect(lambda: self._open_admin_dialog(ad))
        self._admin_btn = btn
        self._add_logout_btn()

    def _add_logout_btn(self):
        central = self.centralWidget()
        logout_btn = QPushButton("Logout", central)
        logout_btn.setFixedSize(100, 28)
        logout_btn.setStyleSheet(
            "font-size: 11px; border: 1px solid #30363d; "
            "border-radius: 8px; padding: 2px 8px; background: #21262d; "
            "color: #6e7681; position: absolute; top: 10px; right: 120px;"
        )
        logout_btn.move(central.width() - 230, 10)
        logout_btn.raise_()
        logout_btn.clicked.connect(self._logout)
        self._logout_btn = logout_btn

    def _logout(self):
        self.close()

    def _open_admin_dialog(self, ad_module):
        dlg = ad_module.AdminDialog(self.db, self)
        dlg.exec_()

    def resizeEvent(self, event):
        super().resizeEvent(event)
        if hasattr(self, '_admin_btn'):
            self._admin_btn.move(self.width() - 340, 10)
        if hasattr(self, '_logout_btn'):
            self._logout_btn.move(self.width() - 230, 10)

    def _inject_user(self):
        js = f"""
        document.addEventListener('DOMContentLoaded', function() {{
            var badge = document.createElement('div');
            badge.id = 'auth-user-badge';
            badge.style.cssText = 'position:fixed;bottom:8px;right:12px;'
                + 'font-size:11px;color:var(--text-muted,#6e7681);'
                + 'background:var(--surface,#21262d);padding:3px 10px;'
                + 'border-radius:10px;z-index:9999;'
                + 'border:1px solid var(--border,#30363d);';
            badge.textContent = '\U0001F464 {self.user['display_name']} | {self.user['role']}';
            document.body.appendChild(badge);
        }});
        """
        self.web.page().runJavaScript(js)

    def closeEvent(self, event):
        event.accept()
