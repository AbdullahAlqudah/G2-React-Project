import { useMarketplaceLocale as useUiLocale } from "../../marketplace/theme/languageContext";
import { useState } from "react";
import { formatUiNumber } from "../../../components/common/displayFormats";
import { useNavigate, useParams } from "react-router-dom";
import { Plus, Trash2, Code2 } from "lucide-react";
import {
  Button,
  Field,
  LinkButton,
  Notice,
  Pagination,
  Table,
} from "../../dev1/ui";
import { unknown } from "../../dev1/formatters";
import { useReadQuery } from "../../dev1/dataApi";
import {
  ListPage,
  EditFrame,
  QueryContent,
  Confirm,
  TextLink,
} from "../components/AdminUI";
import { useAdminAction } from "../components/adminHelpers";

const config = {
  categories: { title: "التصنيفات", one: "تصنيف", field: "name" },
  "career-paths": { title: "المسارات والمهارات", one: "مسار", field: "title" },
  skills: { title: "المهارات", one: "مهارة", field: "name" },
};
const levels = [
  { value: "beginner", label: "مبتدئ" },
  { value: "intermediate", label: "متوسط" },
  { value: "advanced", label: "متقدم" },
];
export function CatalogList({ kind }) {
  const { language, t: trUi } = useUiLocale();

  const c = config[kind],
    base = "/admin/" + kind;
  return (
    <ListPage
      title={c.title}
      subtitle={trUi("اختر عنصراً لتحديث بياناته أو أضف عنصراً جديداً.")}
      url={base}
      action={
        <LinkButton to={base + "/new"} variant="primary">
          <Plus size={18} />
          {trUi("إضافة " + c.one)}
        </LinkButton>
      }
      columns={[
        { label: "الاسم", render: (r) => r[c.field] },
        { label: "التفاصيل", render: (r) => unknown(r.description) },
        {
          label: "الارتباط",
          render: (r) =>
            kind === "career-paths"
              ? formatUiNumber(r.skills?.length ?? 0, language) +
                " " +
                (language === "en" && r.skills?.length === 1
                  ? "Skill"
                  : trUi("مهارات"))
              : "—",
        },
        {
          label: "الإجراء",
          render: (r) => (
            <TextLink to={base + "/" + r.id}>{trUi("تعديل")}</TextLink>
          ),
        },
      ]}
      extra={
        kind === "career-paths" && (
          <div className="cp-bottom-action">
            <LinkButton to="/admin/skills">
              <Code2 size={18} />
              {trUi("إدارة المهارات")}
            </LinkButton>
          </div>
        )
      }
    />
  );
}
export function CatalogEditor({ kind }) {
  const { id } = useParams();
  const q = useReadQuery({ url: "/admin/" + kind + "/" + id }, { skip: !id });
  return id ? (
    <QueryContent query={q}>
      {(item) => <CatalogForm key={kind + id} kind={kind} item={item} />}
    </QueryContent>
  ) : (
    <CatalogForm key={kind} kind={kind} />
  );
}
function CatalogForm({ kind, item }) {
  const { t: trUi } = useUiLocale();

  const c = config[kind],
    base = "/admin/" + kind,
    navigate = useNavigate(),
    action = useAdminAction();
  const [name, setName] = useState(item?.[c.field] || ""),
    [description, setDescription] = useState(item?.description || ""),
    [confirm, setConfirm] = useState(false),
    [showSkills, setShowSkills] = useState(false);
  if (confirm)
    return (
      <Confirm
        title={trUi("تأكيد الحذف؟")}
        detail="لن يمكن استرجاع العنصر بعد حذفه. يمنع الخادم حذف العناصر المرتبطة."
        error={action.error}
        busy={action.busy}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          action.run({ url: base + "/" + item.id, method: "DELETE" }, () =>
            navigate(base),
          )
        }
      />
    );
  return (
    <EditFrame
      title={trUi((item ? "تعديل " : "إضافة ") + c.one)}
      side={
        item && (
          <>
            {kind === "career-paths" && (
              <Button
                variant="secondary"
                onClick={() => setShowSkills((v) => !v)}
              >
                {trUi("المهارات المرتبطة")}
              </Button>
            )}
            <Button variant="danger" onClick={() => setConfirm(true)}>
              <Trash2 size={18} />
              {trUi("حذف")}
            </Button>
          </>
        )
      }
    >
      <form
        className="cp-stack"
        onSubmit={(e) => {
          e.preventDefault();
          action.run(
            {
              url: item ? base + "/" + item.id : base,
              method: item ? "PATCH" : "POST",
              data: { [c.field]: name, description },
            },
            () => navigate(base),
          );
        }}
      >
        <Field
          label="الاسم"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={255}
        />
        <Field
          label="التفاصيل"
          type="textarea"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Notice error={action.error} />
        <div className="cp-form-actions">
          <Button disabled={action.busy}>{trUi("حفظ")}</Button>
          <LinkButton to={base}>{trUi("إلغاء")}</LinkButton>
        </div>
      </form>
      {showSkills && item && kind === "career-paths" && (
        <SkillAssignment pathId={item.id} />
      )}
    </EditFrame>
  );
}
function SkillAssignment({ pathId }) {
  const { t: trUi } = useUiLocale();
  const url = "/admin/career-paths/" + pathId + "/skills";
  const path = useReadQuery({ url: "/admin/career-paths/" + pathId });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [id, setId] = useState("");
  const [level, setLevel] = useState("beginner");
  const skills = useReadQuery({
    url: "/admin/skills",
    params: { search, page, per_page: 25 },
  });
  const action = useAdminAction();

  return (
    <section className="cp-linked-skills">
      <h2>{trUi("المهارات المرتبطة")}</h2>
      <QueryContent query={path}>
        {(data) => (
          <Table
            rows={data?.skills || []}
            columns={[
              { label: "المهارة", render: (r) => r.name },
              {
                label: "المستوى",
                render: (r) =>
                  trUi(
                    levels.find((l) => l.value === r.pivot?.required_level)
                      ?.label || "—",
                  ),
              },
              {
                label: "الإجراء",
                render: (r) => (
                  <Button
                    variant="danger"
                    disabled={action.busy}
                    onClick={() =>
                      action.run({ url: url + "/" + r.id, method: "DELETE" })
                    }
                  >
                    {trUi("إزالة")}
                  </Button>
                ),
              },
            ]}
          />
        )}
      </QueryContent>
      <Field
        label="البحث عن مهارة"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
          setId("");
        }}
        disabled={action.busy}
      />
      <QueryContent query={skills}>
        {(items, raw) => (
          <>
            <form
              className="cp-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (!id || action.busy) return;
                action.run(
                  {
                    url,
                    method: "POST",
                    data: { skill_id: Number(id), required_level: level },
                  },
                  () => setId(""),
                );
              }}
            >
              <Field
                label="المهارة"
                value={id}
                onChange={(e) => setId(e.target.value)}
                options={[
                  { value: "", label: "اختر مهارة" },
                  ...(items || []).map((r) => ({ value: r.id, label: r.name })),
                ]}
                required
                disabled={action.busy}
              />
              <Field
                label="المستوى المطلوب"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                options={levels}
                disabled={action.busy}
              />
              <Button disabled={action.busy || !id}>
                {trUi("ربط أو تحديث المهارة")}
              </Button>
            </form>
            <Pagination
              meta={raw.meta || raw}
              onPage={(value) => {
                setPage(value);
                setId("");
              }}
            />
          </>
        )}
      </QueryContent>
      <Notice error={action.error} success={action.success} />
    </section>
  );
}
