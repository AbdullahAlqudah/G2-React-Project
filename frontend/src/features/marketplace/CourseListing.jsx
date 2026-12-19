import MarketplaceHeader from './theme/MarketplaceHeader'
import { useMarketplaceLocale } from './theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react'
import { CourseCard } from './FeaturedCourses'
import { fetchCourses } from './catalogSlice'
import './catalog.css'

const defaults = {
  search: '', category_id: '', instructor_id: '', level: '', price_type: '',
  min_price: '', max_price: '', min_rating: '', sort: 'newest',
}
const staticOptions = {
  level: [['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced']],
  price_type: [['free', 'Free'], ['paid', 'Paid']],
  min_rating: [[4, '4 stars and up'], [4.5, '4.5 stars and up'], [5, '5 stars']],
  sort: [['newest', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating_desc', 'Highest rated']],
}

function SelectField({ label, name, value, options, onChange, all = 'Any', error }) {
  const { t } = useMarketplaceLocale()
  return (
    <label className="catalog-field">
      <span>{t(label)}</span>
      <select name={name} value={value} onChange={onChange} aria-invalid={!!error}>
        {all && <option value="">{t(all)}</option>}
        {options.map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}
      </select>
      {error && <span className="catalog-error">{t(error)}</span>}
    </label>
  )
}

export default function CourseListing() {
  const { t } = useMarketplaceLocale()
  const dispatch = useDispatch()
  const { status, query, data, error } = useSelector((state) => state.catalog)
  const [form, setForm] = useState(() => ({ ...defaults, ...query }))
  const [rangeError, setRangeError] = useState('')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const loading = status === 'idle' || status === 'loading'
  const options = data?.filters || { categories: [], instructors: [] }

  useEffect(() => {
    if (status === 'idle') dispatch(fetchCourses({ ...defaults, page: 1 }))
  }, [dispatch, status])

  useEffect(() => { window.scrollTo(0, 0) }, [])

  const change = (event) => {
    setForm((old) => ({ ...old, [event.target.name]: event.target.value }))
    setRangeError('')
  }
  const submit = (event) => {
    event.preventDefault()
    if (form.max_price !== '' && Number(form.max_price) < Number(form.min_price)) {
      setRangeError('Maximum price must be at least the minimum price.')
      return
    }
    dispatch(fetchCourses({ ...form, page: 1 }))
  }
  const reset = () => {
    setForm(defaults)
    setRangeError('')
    dispatch(fetchCourses({ ...defaults, page: 1 }))
  }
  const goToPage = (page) => {
    dispatch(fetchCourses({ ...query, page }))
    document.getElementById('catalog-results')?.scrollIntoView({ block: 'start' })
  }
  const field = (name, label, choices, all) => (
    <SelectField name={name} label={label} value={form[name]} onChange={change}
      options={choices} all={all} error={error?.errors?.[name]?.[0]} />
  )

  return (
    <div className="market-landing catalog-page">
      <title>{t("Browse courses | CareerPath AI")}</title>
      <MarketplaceHeader />
      <main>
        <div className="catalog-intro">
          <h1>{t("Browse courses")}</h1>
          <p>{t("Find courses for the skills you want to learn.")}</p>
        </div>
        <button type="button" className="catalog-toggle" aria-expanded={filtersOpen} aria-controls="catalog-filters"
          onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={18} /> {t("Filters")}</button>
        <div className="catalog-layout">
          <form id="catalog-filters" className={filtersOpen ? 'catalog-form is-open' : 'catalog-form'} onSubmit={submit}>
            <div className="catalog-form-head"><h2>{t("Filters")}</h2><button type="button" disabled={loading} onClick={reset}>{t("Clear filters")}</button></div>
            <fieldset disabled={loading}>
              <label className="catalog-field"><span>{t("Search")}</span><div className="catalog-search">
                <Search size={16} /><input type="search" name="search" value={form.search} maxLength={255} placeholder={t("Search courses")} onChange={change} />
              </div></label>
              {field('category_id', t('Category'), options.categories.map((c) => [c.id, c.name]))}
              {field('instructor_id', t('Instructor'), options.instructors.map((i) => [i.id, i.name]))}
              {field('level', t('Level'), staticOptions.level)}
              {field('price_type', t('Free or paid'), staticOptions.price_type)}
              <div className="catalog-price">
                <label className="catalog-field"><span>{t("Min price")}</span><input type="number" name="min_price" min="0" max="99999999.99" step="0.01" value={form.min_price} onChange={change} placeholder="0" /></label>
                <label className="catalog-field"><span>{t("Max price")}</span><input type="number" name="max_price" min="0" max="99999999.99" step="0.01" value={form.max_price} onChange={change} placeholder={t("Any")} /></label>
              </div>
              {(rangeError || error?.errors?.max_price || error?.errors?.min_price) &&
                <p role="alert" className="catalog-error">{t(rangeError || error.errors.max_price?.[0] || error.errors.min_price?.[0])}</p>}
              {field('min_rating', t('Rating'), staticOptions.min_rating)}
              {field('sort', t('Sort by'), staticOptions.sort, null)}
              <button className="cp-button catalog-apply" type="submit">{t("Apply filters")}</button>
            </fieldset>
          </form>
          <section id="catalog-results" aria-labelledby="catalog-heading">
            <div className="catalog-results-head">
              <h2 id="catalog-heading">{t("Courses")}</h2>
              {status === 'success' && <span role="status">{data.meta.total} {data.meta.total === 1 ? t('course') : t('courses')} {t("found")}</span>}
            </div>
            {loading && <p role="status" className="cp-notice">{t("Loading courses\u2026")}</p>}
            {status === 'error' && <div role="alert" className="cp-notice">{t(error.message)}
              <button onClick={() => dispatch(fetchCourses(query))}>{t("Try again")}</button></div>}
            {status === 'success' && (data.data.length ? (
              <div className="cp-grid catalog-grid">{data.data.map((course) => <CourseCard key={course.id} course={course} />)}</div>
            ) : (
              <div className="cp-notice"><p>{t("No courses found.")}</p><button onClick={reset}>{t("Clear filters")}</button></div>
            ))}
            {status === 'success' && data.meta.last_page > 1 && (
              <nav className="catalog-pagination" aria-label="Pagination">
                <button disabled={data.meta.current_page <= 1} onClick={() => goToPage(data.meta.current_page - 1)}><ChevronLeft size={18} /> {t("Previous")}</button>
                <span>{t("Page")} {data.meta.current_page} {t("of")} {data.meta.last_page}</span>
                <button disabled={data.meta.current_page >= data.meta.last_page} onClick={() => goToPage(data.meta.current_page + 1)}>{t("Next")} <ChevronRight size={18} /></button>
              </nav>
            )}
          </section>
        </div>
      </main>
      <footer><Link className="cp-brand" to="/"><span dir="ltr">CareerPath <b>AI</b></span></Link></footer>
    </div>
  )
}
