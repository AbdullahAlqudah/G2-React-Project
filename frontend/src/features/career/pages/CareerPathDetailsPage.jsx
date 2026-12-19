import { useMarketplaceLocale as useUiLocale } from "../../marketplace/theme/languageContext";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useParams, Link, useLocation, useNavigate } from "react-router-dom";
import { selectCurrentUser } from "../../auth/authSlice";
import { homeForUser } from "../../../routes/homeForUser";
import { ArrowRight, CheckCircle } from "lucide-react";

import { fetchCareerPath, saveCareerGoal } from "../careerSlice";

import "../career.css";

export default function CareerPathDetailsPage() {
  const { t: trUi } = useUiLocale();

  const { id } = useParams();
  const dispatch = useDispatch();
  const user = useSelector(selectCurrentUser);
  const location = useLocation();
  const navigate = useNavigate();

  const { selectedPath, loading, saving, error } = useSelector(
    (state) => state.career,
  );

  useEffect(() => {
    const request = dispatch(fetchCareerPath(id));
    return () => request.abort();
  }, [dispatch, id]);

  function handleSelectCareer() {
    if (!user) {
      navigate("/login/student", {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    if (user.role !== "student") return;
    if (user.status !== "active" || !user.email_verified) {
      navigate(homeForUser(user), {
        state: { from: location.pathname + location.search },
      });
      return;
    }
    dispatch(saveCareerGoal(Number(id)));
  }

  function getLevelName(level) {
    if (level === "beginner") {
      return "مبتدئ";
    }

    if (level === "intermediate") {
      return "متوسط";
    }

    if (level === "advanced") {
      return "متقدم";
    }

    return level;
  }

  const isSelected = user?.career_path_id === Number(id);

  return (
    <section className="career-page">
      <div className="career-container">
        <Link to="/career-paths" className="career-link">
          <ArrowRight size={18} />
          {trUi("العودة إلى المسارات المهنية")}
        </Link>

        {loading && (
          <div className="career-message">
            {trUi("جاري تحميل تفاصيل المسار...")}
          </div>
        )}

        {error && (
          <div className="career-error" role="alert">
            {error}
          </div>
        )}

        {!loading && selectedPath && selectedPath.id === Number(id) && (
          <>
            <div className="career-details-header">
              <span className="career-label">{trUi("المسار المهني")}</span>

              <h1>{selectedPath.title}</h1>

              <p>{selectedPath.description}</p>

              <button
                className="career-button"
                onClick={handleSelectCareer}
                disabled={
                  saving || isSelected || (!!user && user.role !== "student")
                }
              >
                {saving
                  ? trUi("جاري الحفظ...")
                  : isSelected
                    ? trUi("تم اختيار المسار")
                    : user && user.role !== "student"
                      ? trUi("تحديد المسار متاح للطلاب فقط")
                      : trUi("اختر هذا المسار")}
              </button>

              {isSelected && (
                <>
                  <p className="career-success">
                    {trUi("تم تحديد هدفك المهني.")}
                  </p>

                  <div className="career-next-steps">
                    <h3>{trUi("خطوتك التالية")}</h3>

                    <div className="career-next-actions">
                      <Link to="/career-analysis">
                        {trUi(
                          user.has_cv
                            ? "تحليل الفجوة المهارية"
                            : "رفع السيرة الذاتية",
                        )}
                      </Link>

                      <Link to="/roadmap">{trUi("الخطة التعليمية")}</Link>

                      <Link to="/recommendations">
                        {trUi("توصيات الدورات")}
                      </Link>

                      <Link to="/mock-interviews">
                        {trUi("المقابلة التدريبية")}
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="career-heading">
              <h2>{trUi("المهارات المطلوبة")}</h2>

              <p>
                {selectedPath.skills_count}
                {trUi(" مهارات تحتاجها لهذا المسار المهني.")}
              </p>
            </div>

            <div className="career-skills-grid">
              {selectedPath.skills.map((skill) => (
                <article className="career-skill-card" key={skill.id}>
                  <CheckCircle size={22} className="career-skill-icon" />

                  <div>
                    <h3>{skill.name}</h3>
                    <p>{skill.description}</p>

                    <span className={`career-level ${skill.required_level}`}>
                      {trUi(getLevelName(skill.required_level))}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
