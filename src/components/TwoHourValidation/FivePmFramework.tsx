import { useQuery } from '@apollo/client/react'
import { Box, CircularProgress, Typography } from '@mui/material'
import { GET_FIVE_PM_FRAMEWORK, type GetFivePmFrameworkQueryResult } from '../../graphql/fivePm'
import FivePmForm from './FivePmForm'
import ErrorAlert from 'domains/core/components/ErrorAlert'

type FivePmFrameworkProps = {
  ideaId: string
  canvasId: string
}

const FivePmFramework = ({ ideaId, canvasId }: FivePmFrameworkProps) => {
  const { data, loading, error } = useQuery<GetFivePmFrameworkQueryResult>(GET_FIVE_PM_FRAMEWORK, {
    variables: { ideaId },
  })

  return (
    <Box>
      <Typography variant="h5" component="h2">
        5 PM Pre-Validation Framework
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2, maxWidth: '75ch' }}>
        Evaluate the idea before you build anything. Work through each P in order of importance,
        from Problem down to Pain to Validate, then save your answers. Answers marked for the canvas
        can be added to your lean canvas as new assumptions.
      </Typography>
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: -1, mb: 2 }}>
        Based on the 5 PM framework from Rob Walling&apos;s book <cite>Idea to Traction</cite>.
      </Typography>

      <ErrorAlert error={error} label="Couldn't load the framework" action="load" />
      {loading && !data && (
        <Box sx={{ display: 'flex', justifyContent: 'center', pt: 6 }}>
          <CircularProgress size={28} />
        </Box>
      )}
      {data && <FivePmForm key={ideaId} framework={data.fivePmFramework} canvasId={canvasId} />}
    </Box>
  )
}

export default FivePmFramework
