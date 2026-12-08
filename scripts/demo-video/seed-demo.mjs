import { API_URL as API, writeJson } from './config.mjs'

const gql = async (query, variables = {}) => {
  const r = await fetch(API, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
  const j = await r.json()
  if (j.errors) throw new Error(JSON.stringify(j.errors))
  return j.data
}
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)

const { ideas } = await gql(`{ ideas { id name isDefault } }`)
const mk = async (name, description) =>
  (
    await gql(
      `mutation($i: CreateIdeaInput!) { createIdea(input: $i) { id canvas { id sections { id name } } } }`,
      { i: { name, description } }
    )
  ).createIdea

const idea = await mk(
  'Crewshift',
  'A shift-swap app that lets restaurant staff trade shifts in minutes, with manager approval built in.'
)
await mk('Plantpost', 'Monthly houseplant care kits for apartment dwellers.')
await mk('Gigledger', 'Bookkeeping on autopilot for freelance musicians.')
await gql(`mutation($id: ID!) { setDefaultIdea(id: $id) { id } }`, { id: idea.id })
for (const old of ideas)
  await gql(`mutation($id: ID!) { deleteIdea(id: $id) { id } }`, { id: old.id })

const answers = {
  'problem.statement':
    'Restaurant staff who need a night off spend hours texting coworkers to find cover, and managers rebuild the schedule by hand.',
  'problem.urgency':
    'Urgent and important: an uncovered shift means short staffing on a busy night.',
  'problem.searching':
    '"Shift swap app" gets ~1.9k searches a month; r/TalesFromYourServer threads ask for this weekly.',
  'purchaser.who': 'General managers of independent restaurants with 15–60 hourly staff.',
  'purchaser.adoption': 'Moderate. They already use POS and scheduling tools, but hate switching.',
  'purchaser.abilityToPay':
    'Tight margins, but they pay for anything that cuts overtime and no-shows.',
  'purchaser.sophistication': 'Small business owners, not enterprise buyers.',
  'pricingModel.willingToPay':
    'Competitors charge $3–4 per employee per month, and GMs we spoke to pay it.',
  'pricingModel.type': 'subscription',
  'pricingModel.price': '49',
  'pricingModel.billingPeriod': 'monthly',
  'market.size': '~660k restaurants in the US; ~200k independents with 15+ staff.',
  'market.reach': 'Restaurant subreddits, GM Facebook groups and POS marketplace listings.',
  'market.maturity': 'Mature scheduling market, but shift swapping is still bolted on.',
  'market.competition':
    '7shifts, Homebase, When I Work. All bundle swapping inside a full scheduler.',
  'productFounderFit.advantage':
    'Five years as a line cook and FOH manager, plus a network of 40+ GMs.',
  'productFounderFit.motivation': 'Lived this pain every weekend.',
}
await gql(
  `mutation($id: ID!, $a: [FivePmAnswerInput!]!) { saveFivePmAnswers(ideaId: $id, answers: $a) { ideaId } }`,
  {
    id: idea.id,
    a: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })),
  }
)

const sec = Object.fromEntries(idea.canvas.sections.map((s) => [s.name, s.id]))
const A = async (section, description) =>
  (
    await gql(`mutation($i: CreateAssumptionInput!) { createAssumption(input: $i) { id } }`, {
      i: { canvasSectionId: sec[section], description },
    })
  ).createAssumption.id
const fact = (assumptionId, text, supports, sources = []) =>
  gql(`mutation($i: CreateFactInput!) { createFact(input: $i) { id } }`, {
    i: { assumptionId, text, supports, sources },
  })
const note = (assumptionId, content) =>
  gql(`mutation($i: CreateAssumptionNoteInput!) { createAssumptionNote(input: $i) { id } }`, {
    i: { assumptionId, content },
  })

const aPain = await A('Problem', 'Finding cover for a shift takes over an hour of texting')
const aNoShow = await A('Problem', 'No-shows cost a typical restaurant $1,500+ a month')
await A('Solution', 'Post a shift, qualified coworkers claim it, manager approves in one tap')
await A('Solution', 'Swaps sync back to the existing schedule automatically')
const aUvp = await A('Unique Value Proposition', 'Cover any shift in under 10 minutes')
const aSignups = await A('Key Metrics', 'Waitlist sign-ups (last 28 days)')
await A('Key Metrics', 'Weekly swaps per restaurant')
const aSeg = await A('Customer Segments', 'Independent restaurants with 15–60 hourly staff')
await A('Customer Segments', 'Servers and line cooks aged 18–35')
const aReddit = await A('Channels', 'Restaurant subreddits drive early sign-ups')
await A('Channels', 'POS marketplace listings')
await A('Unfair Advantage', 'Founder network of 40+ restaurant GMs')
await A('Cost Structure', 'Hosting and SMS under $400 a month at 100 restaurants')
const aPrice = await A('Revenue Streams', '$49 per location per month')

await fact(aPain, '9 of 12 servers interviewed said finding cover takes 45+ minutes', true, [
  'https://example.com/interview-notes',
])
await fact(aPain, '2023 Toast survey: 41% of staff cite scheduling as a top frustration', true, [
  'https://pos.toasttab.com/blog',
])
await fact(aNoShow, 'Two GMs said no-shows are rare since they moved to group chats', false)
await fact(aSeg, '38 GMs from independent restaurants joined the waitlist in week one', true)
await note(aUvp, 'Test this line on the landing page against "Never work a shift you can\'t make".')
await note(aPrice, 'Two GMs balked at per-employee pricing; flat per-location may convert better.')

const tc = async (assumptionId, i) =>
  (
    await gql(`mutation($i: CreateTestCardInput!) { createTestCard(input: $i) { id } }`, {
      i: { assumptionId, criteria: i.successCriteria, cost: 0, ...i },
    })
  ).createTestCard.id
const tWaitlist = await tc(aSeg, {
  description: 'Landing page waitlist',
  status: 'testing',
  hypothesis: 'We believe restaurant GMs want a dedicated shift-swap tool',
  method: 'Launch a landing page and share it in GM communities',
  successCriteria: '150 waitlist sign-ups by the due date',
  targetAudience: 'Independent restaurant GMs',
  dueDate: day(14),
  cost: 120,
})
const tReddit = await tc(aReddit, {
  description: 'Reddit launch post',
  status: 'testing',
  hypothesis: 'We believe restaurant subreddits are our cheapest channel',
  method: 'Post a founder story in r/restaurateur and r/KitchenConfidential',
  successCriteria: 'At least 30% of sign-ups tagged Reddit',
  targetAudience: 'Restaurant staff and managers',
  dueDate: day(10),
  cost: 0,
})
await tc(aPain, {
  description: 'Server interviews',
  status: 'validated',
  hypothesis: 'We believe finding cover is a top-3 pain for servers',
  method: '12 interviews at local restaurants',
  successCriteria: '8 of 12 rank it top-3',
  targetAudience: 'Servers',
  dueDate: day(-12),
  cost: 60,
})
await tc(aNoShow, {
  description: 'No-show cost survey',
  status: 'inconclusive',
  hypothesis: 'We believe GMs can put a dollar figure on no-shows',
  method: 'Survey 20 GMs',
  successCriteria: '70% estimate over $1,000/month',
  targetAudience: 'GMs',
  dueDate: day(-5),
  cost: 0,
})
await tc(aPrice, {
  description: 'Pricing page smoke test',
  status: 'defined',
  hypothesis: 'We believe GMs will pay $49 per location',
  method: 'Add a Pricing page with a "Start trial" button',
  successCriteria: '5% of visitors click Start trial',
  targetAudience: 'GMs on the waitlist',
  dueDate: day(30),
  cost: 0,
})
await tc(aUvp, {
  description: 'Headline A/B test',
  status: 'defined',
  hypothesis: 'We believe "Cover any shift in 10 minutes" beats our current headline',
  method: 'A/B test on the landing page',
  successCriteria: 'Variant converts 20% better',
  targetAudience: 'Landing page visitors',
  dueDate: day(21),
  cost: 0,
})
await tc(aPrice, {
  description: 'Per-employee pricing interviews',
  status: 'invalidated',
  hypothesis: 'We believe GMs prefer per-employee pricing',
  method: 'Pitch pricing in 6 GM calls',
  successCriteria: '4 of 6 prefer per-employee',
  targetAudience: 'GMs',
  dueDate: day(-20),
  cost: 0,
})

const conn = (
  await gql(
    `mutation($id: ID!, $i: AnalyticsConnectionInput!) { createAnalyticsConnection(ideaId: $id, input: $i) { id } }`,
    {
      id: idea.id,
      i: { provider: 'sender', name: 'Waitlist (Sender.net)', config: [], secret: 'demo-token' },
    }
  )
).createAnalyticsConnection.id

await gql(
  `mutation($a: ID!, $i: AssumptionMetricInput!) { setAssumptionMetric(assumptionId: $a, input: $i) { id } }`,
  {
    a: aSignups,
    i: {
      connectionId: conn,
      query: { metrics: ['newSubscribers'] },
      aggregation: 'total',
      rangeDays: 28,
    },
  }
)
const ev = (testCardId, input) =>
  gql(
    `mutation($t: ID!, $i: AnalyticsEvidenceInput!) { createAnalyticsEvidence(testCardId: $t, input: $i) { id } }`,
    { t: testCardId, i: input }
  )
await ev(tWaitlist, {
  title: 'Waitlist sign-ups',
  connectionId: conn,
  query: { metrics: ['newSubscribers'] },
  startDate: day(-27),
  rule: { kind: 'targetByDueDate', target: 150, minDays: 5 },
})
await ev(tReddit, {
  title: 'Share of sign-ups from Reddit',
  connectionId: conn,
  query: { metrics: ['newSubscribers'], dimension: 'group' },
  startDate: day(-27),
  rule: { kind: 'shareOf', keys: ['Reddit'], atLeast: 0.3, minSample: 30 },
})

await gql(`mutation($id: ID!) { addPresetWidgets(ideaId: $id) { id } }`, { id: idea.id })
await gql(
  `mutation($id: ID!, $i: DashboardWidgetInput!) { addDashboardWidget(ideaId: $id, input: $i) { id } }`,
  {
    id: idea.id,
    i: {
      type: 'topList',
      title: 'Sign-ups by source',
      width: 6,
      connectionId: conn,
      query: { metrics: ['newSubscribers'], dimension: 'group', limit: 5 },
    },
  }
)
writeJson('idea.json', { id: idea.id })
console.log(idea.id)
