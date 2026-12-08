export type SectionDefinition = {
  id: string
  title: string
  gridArea: string
  hint: string
}

export const sections: SectionDefinition[] = [
  {
    id: 'problem',
    title: 'Problem',
    gridArea: 'problem',
    hint: 'The top problems your customers need solved',
  },
  { id: 'solution', title: 'Solution', gridArea: 'solution', hint: 'How you solve each problem' },
  {
    id: 'metrics',
    title: 'Key Metrics',
    gridArea: 'metrics',
    hint: 'The numbers that tell you it is working',
  },
  {
    id: 'valueProposition',
    title: 'Unique Value Proposition',
    gridArea: 'value',
    hint: 'Why you are different and worth attention',
  },
  {
    id: 'unfairAdvantage',
    title: 'Unfair Advantage',
    gridArea: 'advantage',
    hint: 'What cannot easily be copied or bought',
  },
  { id: 'channels', title: 'Channels', gridArea: 'channels', hint: 'How you reach your customers' },
  {
    id: 'customerSegments',
    title: 'Customer Segments',
    gridArea: 'customers',
    hint: 'Who you are building for',
  },
  {
    id: 'costStructure',
    title: 'Cost Structure',
    gridArea: 'costs',
    hint: 'What it costs to operate',
  },
  {
    id: 'revenueStreams',
    title: 'Revenue Streams',
    gridArea: 'revenue',
    hint: 'How the business makes money',
  },
]

export const canvasGridTemplateAreas = `
  "problem solution value advantage customers"
  "problem metrics  value channels  customers"
  "costs   costs    revenue revenue   revenue"
`
