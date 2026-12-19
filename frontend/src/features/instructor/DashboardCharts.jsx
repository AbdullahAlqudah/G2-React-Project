import { formatUiNumber } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './presentation'

const grid = '#d5e1f5'
const blue = '#2058e8'

export function EnrollmentChart({ months }) {
  const { language, t: trUi } = useUiLocale()

  return <section className="iw-panel iw-stack">
    <h2>{trUi("تسجيلات جديدة في دوراتك")}</h2>
    <small>{trUi("آخر 6 أشهر")}</small>
    <div className="iw-chart" dir="ltr" role="img" aria-label={trUi("تسجيلات جديدة في آخر ستة أشهر")}>
      <ResponsiveContainer>
        <BarChart data={months} margin={{ top: 20, left: 2, right: 3, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="month" reversed={language === 'ar'} tickLine={false} axisLine={{ stroke: grid }} tick={{ fontSize: 12, fill: '#465c79' }} />
          <YAxis hide allowDecimals={false} domain={[0, (max) => Math.max(max + 1, 2)]} />
          <Tooltip formatter={value => formatUiNumber(value, language)} labelStyle={{ direction: language === 'ar' ? 'rtl' : 'ltr' }} />
          <Bar dataKey="enrollments" name={trUi("التسجيلات")} radius={[7, 7, 0, 0]} maxBarSize={38}
            label={{ position: 'top', fill: '#102449', fontSize: 12, formatter: value => formatUiNumber(value, language) }}>
            {months.map((month, index) => <Cell key={month.month} fill={index === months.length - 1 ? blue : '#a5c2ff'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </section>
}

export default function DashboardCharts({ months, units, displayCurrency, setCurrency }) {
  const { language, t: trUi } = useUiLocale()

  return <div className="iw-columns">
    <section className="iw-panel iw-stack"><div className="iw-list-row"><h2>{trUi("الإيرادات الشهرية")}</h2>
      {units.length > 1 && <select aria-label={trUi("عملة الإيرادات")} value={displayCurrency} onChange={(event) => setCurrency(event.target.value)}>
        {units.map((unit) => <option key={unit}>{unit}</option>)}
      </select>}</div>
      <div className="iw-chart" dir="ltr" role="img" aria-label={trUi("الإيرادات الشهرية")}><ResponsiveContainer>
        <BarChart data={months}><CartesianGrid vertical={false} stroke={grid} /><XAxis dataKey="month" reversed={language === 'ar'} />
          <YAxis width={45} tickFormatter={value => formatUiNumber(value, language)} /><Tooltip formatter={(value) => money(value, displayCurrency, language)} />
          <Bar dataKey="earnings" name={trUi("الإيرادات")} fill={blue} radius={[6, 6, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer></div>
    </section>
    <section className="iw-panel iw-stack"><h2>{trUi("أداء الطلاب")}</h2>
      <div className="iw-chart" dir="ltr" role="img" aria-label={trUi("متوسط علامات الاختبارات")}><ResponsiveContainer>
        <LineChart data={months}><CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="month" reversed={language === 'ar'} /><YAxis width={45} domain={[0, 100]} unit="%" tickFormatter={value => formatUiNumber(value, language)} /><Tooltip formatter={(value) => value + '%'} />
          <Line dataKey="score" name={trUi("متوسط الاختبار")} stroke={blue} strokeWidth={3} dot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer></div>
    </section>
  </div>
}
