from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import nsdecls
from docx.oxml import parse_xml
import os

doc = Document()

for section in doc.sections:
    section.top_margin = Cm(1.2)
    section.bottom_margin = Cm(1.2)
    section.left_margin = Cm(1.8)
    section.right_margin = Cm(1.8)

style = doc.styles['Normal']
style.font.name = 'Calibri'
style.font.size = Pt(10.5)
style.font.color.rgb = RGBColor(0x33, 0x33, 0x33)

PRIMARY = RGBColor(0x19, 0x37, 0x64)
ACCENT = RGBColor(0x50, 0x50, 0x50)
DARK = RGBColor(0x33, 0x33, 0x33)
GRAY = RGBColor(0x88, 0x88, 0x88)

def add_section(text):
    p = doc.add_paragraph()
    p.space_before = Pt(8)
    p.space_after = Pt(4)
    run = p.add_run(text.upper())
    run.bold = True
    run.font.size = Pt(12)
    run.font.color.rgb = PRIMARY
    pPr = p._p.get_or_add_pPr()
    pPr.append(parse_xml(
        '<w:pBdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        '<w:bottom w:val="single" w:sz="4" w:space="1" w:color="D2D2D2"/>'
        '</w:pBdr>'
    ))

def add_bullet(text):
    p = doc.add_paragraph(style='List Bullet')
    p.space_before = Pt(1)
    p.space_after = Pt(1)
    p.clear()
    run = p.add_run(text)
    run.font.size = Pt(10)
    run.font.name = 'Calibri'

def add_skill(cat, skills):
    p = doc.add_paragraph()
    p.space_before = Pt(2)
    p.space_after = Pt(2)
    r = p.add_run(cat + ': ')
    r.bold = True
    r.font.size = Pt(10)
    r.font.name = 'Calibri'
    r = p.add_run(skills)
    r.font.size = Pt(10)
    r.font.name = 'Calibri'

def add_job(title, org, location, date):
    p = doc.add_paragraph()
    p.space_before = Pt(6)
    p.space_after = Pt(0)
    r = p.add_run(title)
    r.bold = True
    r.font.size = Pt(11)
    r.font.name = 'Calibri'
    r.font.color.rgb = DARK
    p2 = doc.add_paragraph()
    p2.space_before = Pt(0)
    p2.space_after = Pt(2)
    parts = [org, location, date]
    parts = [x for x in parts if x]
    text = '  |  '.join(parts)
    r = p2.add_run(text)
    r.font.size = Pt(9.5)
    r.font.italic = True
    r.font.color.rgb = ACCENT

# ==================== HEADER ====================
p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
r = p.add_run('SUJEET KUMAR SINGH')
r.bold = True
r.font.size = Pt(20)
r.font.color.rgb = PRIMARY

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.space_after = Pt(2)
r = p.add_run('+91 8340617510  |  sujeeter120@gmail.com  |  github.com/sujeeter120  |  linkedin.com/in/sujeet-singh-2863a916b')
r.font.size = Pt(9)
r.font.color.rgb = ACCENT

p = doc.add_paragraph()
p.alignment = WD_ALIGN_PARAGRAPH.CENTER
p.space_after = Pt(6)
r = p.add_run('Senior Engineer – Calibration (ICE & BEV Powertrain)  |  Mahindra & Mahindra Ltd., Chennai')
r.font.size = Pt(10)
r.font.color.rgb = ACCENT
r.italic = True

# ==================== SUMMARY ====================
add_section('Professional Summary')
p = doc.add_paragraph()
p.space_before = Pt(2)
r = p.add_run(
    'Senior Engineer with 2.5+ years in automotive calibration across both ICE and BEV powertrains '
    'at Mahindra & Mahindra. Expertise in mixed gasoline engine calibration (BS6 Stage II / RDE emissions, '
    'OBD-II, chassis/engine dyno) and VCU calibration (DTE range prediction). Developed surrogate-model-based '
    'optimization using Bayesian methods, reducing calibration effort by ~40%, and built Python-PyQt automation '
    'pipelines for data analysis and reporting. MS(R) in E-Mobility from IIT Guwahati with specialization in '
    'optimization and AI/ML.'
)
r.font.size = Pt(10)

# ==================== EXPERIENCE ====================
add_section('Experience')

add_job('Senior Engineer – Calibration (ICE & BEV Powertrain)', 'Mahindra & Mahindra Ltd., Chennai', '', 'March 2024 – Present')
for b in [
    'Execute mixed gasoline engine calibration across multiple engine variants for BS6 Stage II / RDE emission compliance and OBD-II diagnostics \u2014 optimizing air-fuel ratio, spark timing, knock detection, and after-treatment strategies on chassis dynamometer and engine testbeds.',
    'Developed surrogate-model-based optimization using Bayesian optimization to replace iterative calibration sweeps, reducing calibration effort by ~40% while meeting emission and drivability targets.',
    'Built Python-PyQt automation tools for post-processing INCA/CAN log data with automated energy-flow analysis at component level (battery, inverter, motor) for BEV variants \u2014 reducing report generation time from hours to minutes.',
    'Performed VCU calibration for DTE (Distance-to-Empty) range prediction on EVs, validating energy consumption models across drive cycles and real-world conditions; achieved best-in-class range.',
    'Developed E-Handbook Reader \u2014 centralized browser for ECU functional specifications, enabling calibration engineers to search and cross-reference documents efficiently.',
    'Led homologation for BEV variants, ensuring compliance with AIS regulatory standards.',
    'Received multiple Excellence Awards (Jul 2024, Aug 2024) for automation-driven efficiency in BEV calibration.',
]:
    add_bullet(b)

add_job('Junior Research Fellow', 'Indian Institute of Technology, Bhubaneswar', '', 'July 2023 \u2013 March 2024')
add_bullet('Conducted research in vehicle dynamics and EV control systems; developed simulation models in MATLAB/Simulink for powertrain analysis.')

add_job('Lecturer', 'Girja Devi Polytechnic College, Ara, Bihar', '', 'June 2018 \u2013 July 2021')
add_bullet('Taught Fluid Mechanics, Power Engineering, and Engineering Mathematics over 3 academic years.')

# ==================== EDUCATION ====================
add_section('Education')

for deg, inst, cgpa, yr in [
    ('MS(R) E-Mobility', 'Indian Institute of Technology, Guwahati', '7.96', '2021\u20132023'),
    ('M.Tech (Design & Production)', 'Govind Ballabh Pant University, Pantnagar', '70%', '2016\u20132018'),
    ('B.Tech (Mechanical Engineering)', 'Uttarakhand Technical University, Dehradun', '68.10%', '2010\u20132014'),
]:
    p = doc.add_paragraph()
    p.space_before = Pt(1)
    p.space_after = Pt(1)
    r = p.add_run(deg); r.bold = True; r.font.size = Pt(10)
    r = p.add_run(f'  \u2014  {inst}'); r.font.size = Pt(10); r.font.color.rgb = ACCENT
    r = p.add_run(f'  |  {cgpa}  |  {yr}'); r.font.size = Pt(9.5); r.font.color.rgb = GRAY

# ==================== SKILLS ====================
add_section('Technical Skills')

add_skill('Calibration & Diagnostics', 'INCA | CANalyzer/CANape/CANoe | OBD-II | Chassis Dynamometer | Engine Testbed | AIS Homologation')
add_skill('Programming & Data', 'Python (NumPy, Pandas, Scikit-learn, PyTorch, PyQt, asammdf) | MATLAB/Simulink | SQL | Power BI | MS Excel')
add_skill('Optimization & AI/ML', 'Bayesian Optimization | Surrogate Modeling | Gradient-Based Methods | Machine Learning | Deep Learning')
add_skill('E-Mobility', 'VCU Calibration | Battery/Inverter/Motor Energy Analysis | Drive Cycle Analysis | Range Prediction')

# ==================== ACHIEVEMENTS ====================
add_section('Achievements')

add_bullet('Excellence Award \u2014 Mahindra & Mahindra (Jul 2024, Aug 2024)')
add_bullet('GATE 98th Percentile (2019)')

# ==================== SAVE ====================
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Sujeet_Kumar_Singh_Resume.docx')
if os.path.exists(out):
    os.remove(out)
doc.save(out)
print(f'Saved: {out}')
