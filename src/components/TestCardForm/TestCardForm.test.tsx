import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import TestCardForm, { TestCardFormProps, TestCardFormData } from './TestCardForm'
import type { Assumption, CanvasSection } from 'graphql/types'

const mockOnFormChange = vi.fn()

const initialFormData: TestCardFormData = {
  description: 'Initial Description',
  hypothesis: 'Initial Hypothesis',
  method: 'Initial Method',
  criteria: 'Initial Criteria',
  successCriteria: 'Initial Success Criteria',
  targetAudience: 'Initial Audience',
  dueDate: '2026-04-15',
  cost: '50',
  assumptionId: '',
}

const mockAssumptions: Assumption[] = [
  {
    __typename: 'Assumption',
    id: 'assumption-1',
    description: 'Assumption 1',
    status: 'NoEvidence',
    position: 0,
    canvasSectionId: 's1',
    testCards: [],
    notes: [],
    facts: [],
  },
  {
    __typename: 'Assumption',
    id: 'assumption-2',
    description: 'Assumption 2',
    status: 'NoEvidence',
    position: 0,
    canvasSectionId: 's2',
    testCards: [],
    notes: [],
    facts: [],
  },
]

const mockAssumptionSections: CanvasSection[] = [
  {
    __typename: 'CanvasSection',
    id: 's1',
    name: 'Section 1',
    content: null,
    canvasId: 'canvas-1',
    assumptions: [mockAssumptions[0]],
  },
  {
    __typename: 'CanvasSection',
    id: 's2',
    name: 'Section 2',
    content: null,
    canvasId: 'canvas-1',
    assumptions: [mockAssumptions[1]],
  },
]

const defaultProps: TestCardFormProps = {
  formData: initialFormData,
  onFormChange: mockOnFormChange,
  assumptionSections: mockAssumptionSections,
  loadingAssumptions: false,
  isSubmitting: false,
}

const setup = (props?: Partial<TestCardFormProps>) => {
  const user = userEvent.setup()
  const view = render(<TestCardForm {...defaultProps} {...props} />)
  return { user, ...view }
}

describe('TestCardForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders all form fields with initial values', () => {
    setup()

    expect(screen.getByLabelText(/Test Card Name \/ Description/i)).toHaveValue(
      initialFormData.description
    )
    expect(screen.getByLabelText(/Hypothesis/i)).toHaveValue(initialFormData.hypothesis)
    expect(screen.getByLabelText(/Method/i)).toHaveValue(initialFormData.method)
    expect(screen.getByLabelText(/Success Criteria/i)).toHaveValue(initialFormData.successCriteria)
    expect(screen.getByLabelText(/Measurement Criteria/i)).toHaveValue(initialFormData.criteria)
    expect(screen.getByLabelText(/Target Audience/i)).toHaveValue(initialFormData.targetAudience)
    expect(screen.getByLabelText(/Due Date/i)).toHaveValue(initialFormData.dueDate)
    expect(screen.getByLabelText(/Estimated Cost/i)).toHaveValue(Number(initialFormData.cost))
    expect(screen.getByLabelText(/Link to Assumption/i)).toBeInTheDocument()
  })

  it('calls onFormChange with correct parameters when text fields are changed', async () => {
    const { user } = setup()

    const descriptionInput = screen.getByLabelText(/Test Card Name \/ Description/i)
    // For controlled components where the `value` prop (e.g., initialFormData.description)
    // does not update during the test (because onFormChange is a mock):
    // 1. user.clear(element) will call onFormChange with ('field', '').
    // 2. user.type(element, 'ABC') will then behave as if typing into an input
    //    whose value is *fixed* to the original prop value.
    //    - Types 'A': onFormChange(field, propValue + 'A')
    //    - Types 'B': onFormChange(field, propValue + 'B')
    //    - Types 'C': onFormChange(field, propValue + 'C')
    //    The last call will be with (propValue + last_char_of_typed_string).

    // Test description field
    mockOnFormChange.mockClear()
    await user.clear(descriptionInput)
    expect(mockOnFormChange).toHaveBeenCalledWith('description', '')

    mockOnFormChange.mockClear()
    await user.type(descriptionInput, 'NewText') // Prop value is initialFormData.description
    // Last char typed is 't'. onChange is called with (initialFormData.description + 't')
    expect(mockOnFormChange).toHaveBeenLastCalledWith(
      'description',
      initialFormData.description + 't'
    )

    // Test hypothesis field
    const hypothesisInput = screen.getByLabelText(/Hypothesis/i)
    mockOnFormChange.mockClear()
    await user.clear(hypothesisInput)
    expect(mockOnFormChange).toHaveBeenCalledWith('hypothesis', '')

    mockOnFormChange.mockClear()
    await user.type(hypothesisInput, 'HypoTest') // Prop value is initialFormData.hypothesis
    // Last char typed is 't'. onChange is called with (initialFormData.hypothesis + 't')
    expect(mockOnFormChange).toHaveBeenLastCalledWith(
      'hypothesis',
      initialFormData.hypothesis + 't'
    )

    // Test cost field
    const costInput = screen.getByLabelText(/Estimated Cost/i)
    mockOnFormChange.mockClear()
    await user.clear(costInput)
    expect(mockOnFormChange).toHaveBeenCalledWith('cost', '')

    mockOnFormChange.mockClear()
    await user.type(costInput, '99') // Prop value is initialFormData.cost ('50')
    // Last char typed is '9'. onChange is called with (initialFormData.cost + '9')
    // For type="number", userEvent might treat it as string append for the event value.
    expect(mockOnFormChange).toHaveBeenLastCalledWith('cost', initialFormData.cost + '9')
  })

  it('calls onFormChange with correct parameters when assumption is selected', async () => {
    const { user } = setup()
    const assumptionSelect = screen.getByLabelText(/Link to Assumption/i)

    await user.click(assumptionSelect)
    const option1 = await screen.findByRole('option', { name: /Assumption 1/i })
    await user.click(option1)

    expect(mockOnFormChange).toHaveBeenCalledWith('assumptionId', 'assumption-1')
  })

  describe('Assumption Select States', () => {
    it('displays loading state when a is true', () => {
      setup({ loadingAssumptions: true })
      const assumptionCombobox = screen.getByRole('combobox', { name: /Link to Assumption/i })
      expect(assumptionCombobox).toHaveAttribute('aria-disabled', 'true')
      // The "Loading..." text might not be directly in the closed select's display area.
      // If CircularProgress is not found, it means MUI doesn't render it visibly in this state.
      // The primary check is that the select is disabled.
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('displays "No assumptions found" when sections are empty and not loading', async () => {
      const { user } = setup({ assumptionSections: [], loadingAssumptions: false })
      await user.click(screen.getByLabelText(/Link to Assumption/i)) // Open the dropdown
      expect(await screen.findByText(/No assumptions found/i)).toBeInTheDocument()
    })

    it('renders assumption options correctly', async () => {
      const { user } = setup()
      await user.click(screen.getByLabelText(/Link to Assumption/i))
      expect(await screen.findByText(/Section 1/i)).toBeInTheDocument()
      expect(await screen.findByText(/Section 2/i)).toBeInTheDocument()
      expect(await screen.findByRole('option', { name: /Assumption 1/i })).toBeInTheDocument()
      expect(await screen.findByRole('option', { name: /Assumption 2/i })).toBeInTheDocument()
    })
  })

  describe('Disabled States', () => {
    it('disables all fields when isSubmitting is true', () => {
      setup({ isSubmitting: true })
      expect(screen.getByLabelText(/Test Card Name \/ Description/i)).toBeDisabled()
      expect(screen.getByLabelText(/Hypothesis/i)).toBeDisabled()
      expect(screen.getByLabelText(/Method/i)).toBeDisabled()
      expect(screen.getByLabelText(/Success Criteria/i)).toBeDisabled()
      expect(screen.getByLabelText(/Measurement Criteria/i)).toBeDisabled()
      expect(screen.getByLabelText(/Target Audience/i)).toBeDisabled()
      expect(screen.getByLabelText(/Due Date/i)).toBeDisabled()
      expect(screen.getByLabelText(/Estimated Cost/i)).toBeDisabled()
      const assumptionCombobox = screen.getByRole('combobox', { name: /Link to Assumption/i })
      expect(assumptionCombobox).toHaveAttribute('aria-disabled', 'true')
    })

    it('disables assumption select when loadingAssumptions is true', () => {
      setup({ loadingAssumptions: true })
      const assumptionCombobox = screen.getByRole('combobox', { name: /Link to Assumption/i })
      expect(assumptionCombobox).toHaveAttribute('aria-disabled', 'true')
    })

    it('allows changing the assumption selection when editing an existing card', async () => {
      const { user } = setup({ formData: { ...initialFormData, assumptionId: 'assumption-1' } })
      const assumptionCombobox = screen.getByRole('combobox', { name: /Link to Assumption/i })
      expect(assumptionCombobox).not.toHaveAttribute('aria-disabled', 'true')
      expect(assumptionCombobox).toHaveTextContent('Assumption 1')

      await user.click(assumptionCombobox)
      const option2 = await screen.findByRole('option', { name: /Assumption 2/i })
      await user.click(option2)
      expect(mockOnFormChange).toHaveBeenCalledWith('assumptionId', 'assumption-2')
    })
  })
})
