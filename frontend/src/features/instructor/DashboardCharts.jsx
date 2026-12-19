import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { money } from './presentation'

const grid = '#d5e1f5'
const blue = '#2058e8'

export function EnrollmentChart({ months }) {
  return <section className="iw-panel iw-stack">
    <h2>تسجيلات جديدة في دوراتك</h2>
    <small>آخر 6 أشهر</small>
    <div className="iw-chart" dir="ltr" role="img" aria-label="تسجيلات جديدة في آخر ستة أشهر">
      <ResponsiveContainer>
        <BarChart data={months} margin={{ top: 20, left: 2, right: 3, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="month" reversed tickLine={false} axisLine={{ stroke: grid }} tick={{ fontSize: 12, fill: '#465c79' }} />
          <YAxis hide allowDecimals={false} domain={[0, (max) => Math.max(max + 1, 2)]} />
          <Tooltip labelStyle={{ direction: 'rtl' }} />
          <Bar dataKey="enrollments" name="التسجيلات" radius={[7, 7, 0, 0]} maxBarSize={38}
            label={{ position: 'top', fill: '#102449', fontSize: 12 }}>
            {months.map((month, index) => <Cell key={month.month} fill={index === months.length - 1 ? blue : '#a5c2ff'} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  </section>
}

export default function DashboardCharts({ months, units, displayCurrency, setCurrency }) {
  return <div className="iw-columns">
    <section className="iw-panel iw-stack"><div className="iw-list-row"><h2>الإيرادات الشهرية</h2>
      {units.length > 1 && <select aria-label="عملة الإيرادات" value={displayCurrency} onChange={(event) => setCurrency(event.target.value)}>
        {units.map((unit) => <option key={unit}>{unit}</option>)}
      </select>}</div>
      <div className="iw-chart" dir="ltr" role="img" aria-label="الإيرادات الشهرية"><ResponsiveContainer>
        <BarChart data={months}><CartesianGrid vertical={false} stroke={grid} /><XAxis dataKey="month" reversed />
          <YAxis width={45} /><Tooltip formatter={(value) => money(value, displayCurrency)} />
          <Bar dataKey="earnings" name="الإيرادات" fill={blue} radius={[6, 6, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer></div>
    </section>
    <section className="iw-panel iw-stack"><h2>أداء الطلاب</h2>
      <div className="iw-chart" dir="ltr" role="img" aria-label="متوسط علامات الاختبارات"><ResponsiveContainer>
        <LineChart data={months}><CartesianGrid vertical={false} stroke={grid} />
          <XAxis dataKey="month" reversed /><YAxis width={45} domain={[0, 100]} unit="%" /><Tooltip formatter={(value) => value + '%'} />
          <Line dataKey="score" name="متوسط الاختبار" stroke={blue} strokeWidth={3} dot={{ r: 4 }} />
        </LineChart>
      </ResponsiveContainer></div>
    </section>
  </div>
}
