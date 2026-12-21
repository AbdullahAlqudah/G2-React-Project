import { useMarketplaceLocale } from "../marketplace/theme/languageContext";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { CourseCard } from "../marketplace/FeaturedCourses";
import StudentSignIn from "../marketplace/StudentSignIn";
import {
  fetchRecommendationContext,
  generateRecommendations,
  saveCareerGoal,
} from "./recommendationsSlice";
import "./recommendations.css";

function GoalPicker({ context, busy, save }) {
  const { t } = useMarketplaceLocale();
  const [id, setId] = useState(context.career_path?.id || "");
  return (
    <form
      className="rec-goal"
      onSubmit={(e) => {
        e.preventDefault();
        if (id) save(Number(id));
      }}
    >
      <label>
        {t("Career goal")}
        <select
          required
          value={id}
          disabled={busy}
          onChange={(e) => setId(e.target.value)}
        >
          <option value="">{t("Select a career path")}</option>
          {context.career_paths.map((path) => (
            <option key={path.id} value={path.id}>
              {t(path.title)}
            </option>
          ))}
        </select>
      </label>
      <button
        className="cp-button cp-dark"
        type="submit"
        disabled={busy || !id || Number(id) === context.career_path?.id}
      >
        {t("Save career goal")}
      </button>
      {id && Number(id) !== context.career_path?.id && (
        <p className="rec-goal-note">
          {t(
            "Save your selection to update the skill profile and recommendations.",
          )}
        </p>
      )}
    </form>
  );
}

function SkillGap({ context }) {
  const { t } = useMarketplaceLocale();
  return (
    <section className="rec-skills">
      <div className="cp-section-head">
        <h2>{t("Your skill profile")}</h2>
        <span>
          {t("Level:")} {t(context.student_level || "Not assessed")}
        </span>
      </div>
      <p>
        {t("Saved career goal:")}{" "}
        <strong>{t(context.career_path.title)}</strong>
      </p>
      {context.assessment !== "assessed" && (
        <p className="cp-notice">
          {t(
            "Some or all skills have not been assessed. Recommendations for these skills start at beginner level; they do not represent a failed assessment.",
          )}
        </p>
      )}
      {!context.skills.length ? (
        <p>
          {t("No required skills have been assigned to this career path yet.")}
        </p>
      ) : (
        <ul>
          {context.skills.map((skill) => (
            <li key={skill.id}>
              <div>
                <strong>{skill.name}</strong>
                <small>
                  {t("Required:")} {t(skill.required_level)}
                </small>
              </div>
              <div className="rec-skill-right">
                <span>{skill.score === null ? "—" : skill.score + "%"}</span>
                <span className={"rec-skill-status rec-" + skill.status}>
                  {
                    {
                      met: t("Requirement met"),
                      missing: t("Skill gap"),
                      unassessed: t("Not assessed"),
                    }[skill.status]
                  }
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Results({ result }) {
  const { t } = useMarketplaceLocale();
  if (result.source === "none")
    return (
      <div className="cp-notice" role="status">
        {t(
          "No suitable unenrolled courses match your current skill needs. Explore the",
        )}{" "}
        <Link to="/courses">{t("course catalog")}</Link>{" "}
        {t("for more options.")}
      </div>
    );
  return (
    <section className="rec-results" aria-label={t("Recommended courses")}>
      <h2>{t("Recommended for you")}</h2>
      <p>
        {t(
          "AI-generated reasons may be imperfect. Course details and prices are from the catalog.",
        )}
      </p>
      {[
        ["free", t("Free courses")],
        ["paid", t("Paid courses")],
      ].map(([key, label]) => (
        <section key={key} className="rec-group">
          <h3>{t(label)}</h3>
          {result[key].length === 0 ? (
            <p className="cp-notice">
              {t(
                key === "free"
                  ? "No suitable free courses available."
                  : "No suitable paid courses available.",
              )}
            </p>
          ) : (
            <div className="cp-grid">
              {result[key].map((item) => (
                <div className="rec-card" key={item.course.id}>
                  <CourseCard course={item.course} />
                  <div className="rec-reason">
                    <strong>{t("Why this course?")}</strong>
                    <p dir="auto" lang={result.locale ?? undefined}>{item.reason}</p>
                    <small>
                      {t("Matching skills:")} {item.matching_skills.join(", ")}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </section>
  );
}

export default function Recommendations() {
  const { t, language } = useMarketplaceLocale();
  const dispatch = useDispatch();
  const { context, result, status, error } = useSelector(
    (state) => state.recommendations,
  );
  const [ready, setReady] = useState(false);
  const refresh = () => dispatch(fetchRecommendationContext());
  useEffect(() => {
    let active = true;
    const request = dispatch(fetchRecommendationContext());
    request.finally(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
      request.abort();
    };
  }, [dispatch]);
  const busy = status === "saving" || status === "generating";
  return (
    <div className="market-landing rec-page">
      <title>{t("AI Course Recommendations | CareerPath AI")}</title>
      <main>
        <div className="wishlist-hero rec-hero">
          <h1>{t("Course recommendations")}</h1>
          <p>{t("Find courses that match your skills and career goal.")}</p>
        </div>
        {!ready || status === "idle" || status === "loading" ? (
          <p className="cp-notice" role="status">
            {t("Loading your learning context\u2026")}
          </p>
        ) : status === "guest" ? (
          <StudentSignIn onSuccess={refresh} />
        ) : status === "error" ? (
          <div className="cp-notice" role="alert">
            {t(error)} <button onClick={refresh}>{t("Try again")}</button>
          </div>
        ) : (
          context && (
            <>
              {error && (
                <div className="cp-notice" role="alert">
                  {t(error)}{" "}
                  <button disabled={busy} onClick={refresh}>
                    {t("Refresh")}
                  </button>
                </div>
              )}
              {!context.career_paths.length ? (
                <p className="cp-notice">
                  {t("No career paths are available.")}
                </p>
              ) : (
                <GoalPicker
                  key={context.career_path?.id || "none"}
                  context={context}
                  busy={busy}
                  save={(id) => dispatch(saveCareerGoal(id))}
                />
              )}
              {context.career_path && (
                <>
                  <SkillGap context={context} />
                  <div className="rec-actions">
                    <Link to="/roadmap" className="rec-roadmap-link">
                      {t("View learning roadmap")}
                    </Link>
                    <button
                      type="button"
                      className="cp-button"
                      disabled={busy || !context.skills.length}
                      onClick={() => dispatch(generateRecommendations(language))}
                    >
                      <Sparkles size={18} />{" "}
                      {status === "generating"
                        ? t("Generating…")
                        : result
                          ? t("Regenerate recommendations")
                          : t("Generate recommendations")}
                    </button>
                    {status === "generating" && (
                      <p role="status">
                        {t(
                          "Matching your skills with available courses. This may take up to a minute.",
                        )}
                      </p>
                    )}
                    {status === "saving" && (
                      <p role="status">{t("Saving career goal\u2026")}</p>
                    )}
                  </div>
                  {result && <Results result={result} />}
                </>
              )}
            </>
          )
        )}
      </main>
    </div>
  );
}
