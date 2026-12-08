import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import { Box, IconButton, Link, Stack, Typography } from '@mui/material'
import type { Fact } from 'graphql/types'
import FactStanceChip from './FactStanceChip'
import { isLink } from './factSources'

type FactItemProps = {
  fact: Fact
  disabled: boolean
  onEdit: (fact: Fact) => void
  onDelete: (factId: string) => void
}

const FactItem = ({ fact, disabled, onEdit, onDelete }: FactItemProps) => (
  <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <FactStanceChip supports={fact.supports} />
      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>
        {fact.text}
      </Typography>
      {fact.sources.length > 0 && (
        <Box component="ul" aria-label="Sources" sx={{ m: 0, mt: 0.5, pl: 2 }}>
          {fact.sources.map((source) => (
            <Typography component="li" variant="caption" key={source}>
              {isLink(source) ? (
                <Link href={source} target="_blank" rel="noopener noreferrer">
                  {source}
                </Link>
              ) : (
                source
              )}
            </Typography>
          ))}
        </Box>
      )}
    </Box>
    <Stack direction="row" sx={{ color: 'text.secondary', mr: -0.5, mt: -0.25 }}>
      <IconButton
        aria-label="Edit fact"
        size="small"
        onClick={() => onEdit(fact)}
        disabled={disabled}
      >
        <EditOutlinedIcon sx={{ fontSize: 16 }} />
      </IconButton>
      <IconButton
        aria-label="Delete fact"
        size="small"
        onClick={() => onDelete(fact.id)}
        disabled={disabled}
      >
        <DeleteOutlineIcon sx={{ fontSize: 16 }} />
      </IconButton>
    </Stack>
  </Stack>
)

export default FactItem
