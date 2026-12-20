import { useMarketplaceLocale as useUiLocale } from "../../marketplace/theme/languageContext";
import { useState } from "react";
import { Sparkles, Wallet } from "lucide-react";
import { useReadQuery } from "../../dev1/dataApi";
import {
  Button,
  LinkButton,
  Notice,
  Table,
  Status,
  Pagination,
  Empty,
} from "../../dev1/ui";
import { dateText } from "../../dev1/formatters";
import { Heading, QueryContent } from "../components/AdminUI";
import { useAdminAction } from "../components/adminHelpers";
export function InsightsPage() {
  const { language, t: trUi } = useUiLocale();

  const metrics = useReadQuery({ url: "/admin/ai-insights/metrics" }),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState(null);
  const reports = useReadQuery({
      url: "/admin/ai-insights/reports",
      params: { page },
    }),
    detail = useReadQuery(
      { url: "/admin/ai-insights/reports/" + selected },
      { skip: !selected },
    ),
    action = useAdminAction();
  return (
    <>
      <Heading
        title={trUi("تحليل الأداء")}
        subtitle={trUi("قراءة مقترحة بالذكاء الاصطناعي من بيانات المنصة.")}
        action={
          <LinkButton to="/admin/transactions" variant="primary">
            <Wallet size={18} />
            {trUi("المدفوعات")}
          </LinkButton>
        }
      />
      <QueryContent query={metrics}>
        {(m) => {
          const rate = m?.enrollments?.completion_rate;
          return (
            <div className="cp-dashboard-grid">
              <div className="cp-panel cp-chart">
                <h2>{trUi("نسبة إكمال الدورات")}</h2>
                <p className="cp-subtitle">
                  {trUi("النسبة الحالية حسب التسجيلات المؤهلة")}
                </p>
                {rate == null ? (
                  <Empty>{trUi("لا توجد بيانات كافية.")}</Empty>
                ) : (
                  <>
                    <div className="cp-rate">{rate}%</div>
                    <div className="cp-progress">
                      <div
                        style={{
                          width: Math.min(100, Math.max(0, Number(rate))) + "%",
                        }}
                      />
                    </div>
                  </>
                )}
                <p>
                  {trUi("التسجيلات المكتملة: ")}
                  {m?.enrollments?.completed_enrollments ?? "—"}
                </p>
                <p>
                  {trUi("التسجيلات النشطة: ")}
                  {m?.enrollments?.active_enrollments ?? "—"}
                </p>
              </div>
              <div className="cp-quick">
                <div className="cp-side-note">
                  <b>{trUi("نشاط المتعلمين")}</b>
                  <p>
                    {m?.students?.students_with_recent_learning_activity ?? "—"}
                    {language === "en" &&
                    m?.students?.students_with_recent_learning_activity !== 1
                      ? " students"
                      : trUi(" طالب")}
                  </p>
                </div>
                <div className="cp-side-note">
                  <b>{trUi("مؤشر عدم النشاط")}</b>
                  <p>
                    {m?.enrollments?.potential_dropout_count ?? "—"}
                    {trUi(" تسجيل محتمل الانقطاع، وليس انقطاعاً مؤكداً.")}
                  </p>
                </div>
                <div className="cp-side-note">
                  <b>{trUi("تحليل بالذكاء الاصطناعي")}</b>
                  <p>{trUi("يعتمد على مؤشرات المنصة فقط.")}</p>
                </div>
              </div>
            </div>
          );
        }}
      </QueryContent>
      <div className="cp-report-actions">
        <Button
          disabled={action.busy}
          onClick={() =>
            action.run(
              { url: "/admin/ai-insights/generate", method: "POST" },
              (r) => setSelected(r.data.id),
            )
          }
        >
          <Sparkles size={20} />
          {action.busy ? trUi("جارٍ التحليل...") : trUi("إنشاء تقرير AI")}
        </Button>
        <Notice error={action.error} success={action.success} />
      </div>
      {selected && (
        <QueryContent query={detail}>
          {(report) => (
            <div className="cp-panel cp-report">
              <h2>
                {trUi("تقرير #")}
                {report?.id}
              </h2>
              <Status value={report?.status} />
              {report?.result ? (
                <ReportBody report={report.result} />
              ) : (
                <Empty>{trUi("لا يوجد تقرير مكتمل.")}</Empty>
              )}
              <Button variant="secondary" onClick={() => setSelected(null)}>
                {trUi("إغلاق التقرير")}
              </Button>
            </div>
          )}
        </QueryContent>
      )}
      <h2 className="cp-section-title">{trUi("التقارير السابقة")}</h2>
      <QueryContent query={reports}>
        {(items, raw) => (
          <>
            <Table
              rows={items || []}
              columns={[
                { label: "التقرير", render: (r) => "#" + r.id },
                {
                  label: "التاريخ",
                  render: (r) => dateText(r.created_at, language),
                },
                { label: "الحالة", render: (r) => <Status value={r.status} /> },
                {
                  label: "الإجراء",
                  render: (r) => (
                    <Button
                      variant="secondary"
                      onClick={() => setSelected(r.id)}
                    >
                      {trUi("عرض")}
                    </Button>
                  ),
                },
              ]}
            />
            <Pagination meta={raw} onPage={setPage} />
          </>
        )}
      </QueryContent>
      <div className="cp-form-actions cp-bottom-action">
        <LinkButton to="/admin/courses">{trUi("مراجعة الدورات")}</LinkButton>
        <LinkButton to="/admin/instructors">
          {trUi("طلبات المدرّبين")}
        </LinkButton>
        <LinkButton to="/admin/skills">{trUi("إدارة المهارات")}</LinkButton>
      </div>
    </>
  );
}
function ReportBody({ report }) {
  const { t: trUi } = useUiLocale();

  const labels = {
    summary: "الملخص",
    revenue_analysis: "تحليل الإيرادات",
    student_analysis: "تحليل الطلاب",
    course_performance: "أداء الدورات",
    dropout_analysis: "تحليل عدم النشاط",
    recommendations: "التوصيات",
    demanded_skills: "المهارات المطلوبة",
    course_suggestions: "مقترحات الدورات",
    limitations: "القيود",
  };
  return (
    <>
      {Object.entries(labels).map(
        ([key, label]) =>
          report[key] != null && (
            <section key={key}>
              <h3>{trUi(label)}</h3>
              {Array.isArray(report[key]) ? (
                <ul>
                  {report[key].map((item, i) => (
                    <li key={i}>
                      {typeof item === "object" ? (
                        <>
                          <b>{item.title}</b> — {item.reason} ({item.priority})
                        </>
                      ) : (
                        String(item)
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p dir="auto">{String(report[key])}</p>
              )}
            </section>
          ),
      )}
    </>
  );
}
