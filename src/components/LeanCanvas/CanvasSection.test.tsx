import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { BrowserRouter } from 'react-router-dom'
import CanvasSection from './CanvasSection'
import type { CanvasSection as CanvasSectionType, Assumption } from '../../graphql/types'

vi.mock('./AssumptionCard', () => ({
  default: ({
    assumption,
    onDeleteClick,
    onEditClick,
    deletingAssumption,
  }: {
    assumption: Assumption
    onDeleteClick: (id: string, testCardsCount: number) => void
    onEditClick: (id: string, description: string) => void
    deletingAssumption: boolean
  }) => (
    <div data-testid={`assumption-card-${assumption.id}`}>
      <span>{assumption.description}</span>
      <button
        onClick={() => onDeleteClick(assumption.id, assumption.testCards.length)}
        disabled={deletingAssumption}
      >
        Delete {assumption.id}
      </button>
      <button onClick={() => onEditClick(assumption.id, assumption.description)}>
        Edit {assumption.id}
      </button>
    </div>
  ),
}))

const mockSectionDef = {
  id: 'section-1',
  title: 'Problem',
  gridArea: 'problem',
}

const mockAssumptions: Assumption[] = [
  {
    __typename: 'Assumption',
    id: 'assumption-1',
    description: 'Users need a better solution',
    status: 'NoEvidence',
    position: 0,
    canvasSectionId: 'section-1',
    notes: [],
    facts: [],
    testCards: [{ __typename: 'TestCard', id: 'test-card-1' }],
  },
  {
    __typename: 'Assumption',
    id: 'assumption-2',
    description: 'Market has demand for this',
    status: 'EvidenceSupporting',
    position: 1,
    canvasSectionId: 'section-1',
    notes: [],
    facts: [],
    testCards: [],
  },
]

const mockSectionData: CanvasSectionType = {
  __typename: 'CanvasSection',
  id: 'section-1',
  name: 'Problem',
  content: null,
  canvasId: 'canvas-1',
  assumptions: mockAssumptions,
}

const setup = (props: Partial<Parameters<typeof CanvasSection>[0]> = {}) => {
  const defaultProps = {
    sectionDef: mockSectionDef,
    sectionData: mockSectionData,
    onAddAssumption: vi.fn(),
    onDeleteClick: vi.fn(),
    onEditClick: vi.fn(),
    onNotesClick: vi.fn(),
    onFactsClick: vi.fn(),
    onReorderAssumptions: vi.fn(),
    creatingAssumption: false,
    deletingAssumption: false,
  }

  return {
    user: userEvent.setup(),
    mockOnAddAssumption: defaultProps.onAddAssumption,
    mockOnDeleteClick: defaultProps.onDeleteClick,
    mockOnEditClick: defaultProps.onEditClick,
    mockOnNotesClick: defaultProps.onNotesClick,
    mockOnFactsClick: defaultProps.onFactsClick,
    mockOnReorderAssumptions: defaultProps.onReorderAssumptions,
    ...render(
      <BrowserRouter>
        <CanvasSection {...defaultProps} {...props} />
      </BrowserRouter>
    ),
  }
}

describe('CanvasSection', () => {
  it('should render section title', () => {
    setup()

    expect(screen.getByRole('heading', { name: 'Problem' })).toBeInTheDocument()
  })

  it('should render add assumption button when sectionData exists', () => {
    setup()

    expect(screen.getByRole('button', { name: 'Add assumption' })).toBeInTheDocument()
  })

  it('should not render add assumption button when sectionData is undefined', () => {
    setup({ sectionData: undefined })

    expect(screen.queryByRole('button', { name: 'Add assumption' })).not.toBeInTheDocument()
  })

  it('should call onAddAssumption when add button is clicked', async () => {
    const { user, mockOnAddAssumption } = setup()

    await user.click(screen.getByRole('button', { name: 'Add assumption' }))

    expect(mockOnAddAssumption).toHaveBeenCalledTimes(1)
    expect(mockOnAddAssumption).toHaveBeenCalledWith('section-1')
  })

  it('should disable add assumption button when creatingAssumption is true', () => {
    setup({ creatingAssumption: true })

    expect(screen.getByRole('button', { name: 'Add assumption' })).toBeDisabled()
  })

  it('should render all assumptions in the section', () => {
    setup()

    expect(screen.getByTestId('assumption-card-assumption-1')).toBeInTheDocument()
    expect(screen.getByTestId('assumption-card-assumption-2')).toBeInTheDocument()
    expect(screen.getByText('Users need a better solution')).toBeInTheDocument()
    expect(screen.getByText('Market has demand for this')).toBeInTheDocument()
  })

  it('should pass correct props to AssumptionCard components', () => {
    setup({ deletingAssumption: true })

    expect(screen.getByRole('button', { name: 'Delete assumption-1' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete assumption-2' })).toBeDisabled()
  })

  it('should handle section with no assumptions', () => {
    const emptySectionData: CanvasSectionType = {
      ...mockSectionData,
      assumptions: [],
    }
    setup({ sectionData: emptySectionData })

    expect(screen.getByRole('heading', { name: 'Problem' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add assumption' })).toBeInTheDocument()
    expect(screen.queryByTestId('assumption-card-assumption-1')).not.toBeInTheDocument()
  })

  it('should forward delete clicks from assumption cards', async () => {
    const { user, mockOnDeleteClick } = setup()

    await user.click(screen.getByRole('button', { name: 'Delete assumption-1' }))

    expect(mockOnDeleteClick).toHaveBeenCalledTimes(1)
    expect(mockOnDeleteClick).toHaveBeenCalledWith('assumption-1', 1)
  })

  it('should forward edit clicks from assumption cards', async () => {
    const { user, mockOnEditClick } = setup()

    await user.click(screen.getByRole('button', { name: 'Edit assumption-1' }))

    expect(mockOnEditClick).toHaveBeenCalledTimes(1)
    expect(mockOnEditClick).toHaveBeenCalledWith('assumption-1', 'Users need a better solution')
  })

  it('should use correct grid area from sectionDef', () => {
    const customSectionDef = {
      id: 'section-2',
      title: 'Solution',
      gridArea: 'solution',
    }
    setup({ sectionDef: customSectionDef })

    expect(screen.getByRole('heading', { name: 'Solution' })).toBeInTheDocument()
  })

  it('should show the assumption count', () => {
    setup()

    expect(screen.getByLabelText('2 assumptions')).toHaveTextContent('2')
  })

  it('should show the section hint when there are no assumptions', () => {
    setup({
      sectionDef: { ...mockSectionDef, hint: 'The top problems your customers need solved' },
      sectionData: { ...mockSectionData, assumptions: [] },
    })

    expect(screen.getByText('The top problems your customers need solved')).toBeInTheDocument()
    expect(screen.queryByLabelText(/assumptions$/)).not.toBeInTheDocument()
  })

  it('should hide the section hint once assumptions exist', () => {
    setup({
      sectionDef: { ...mockSectionDef, hint: 'The top problems your customers need solved' },
    })

    expect(
      screen.queryByText('The top problems your customers need solved')
    ).not.toBeInTheDocument()
  })
})
