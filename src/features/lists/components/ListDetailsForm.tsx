import { Box, Button, Dialog, Input, chakra } from '@chakra-ui/react'
import { X } from 'lucide-react'
import { useId, useRef } from 'react'
import {
  useListDetailsDraft,
  type ListDetailsDraftParams,
} from '@/features/lists/useListDetailsDraft'
import type { ListDetailsFormError } from '@/features/lists/types'
import { ListAppearanceFields } from './ListAppearanceFields'

export type ListDetailsFormProps = ListDetailsDraftParams & {
  onCancel: () => void
  error: ListDetailsFormError | null
}

export function ListDetailsForm(props: ListDetailsFormProps) {
  const { initialDetails, onCancel, pending, error } = props
  const {
    draft,
    selectColor,
    selectIcon,
    handleNameChange,
    submitDisabled,
    handleSubmit,
  } = useListDetailsDraft(props)
  const title = initialDetails ? 'Upraviť zoznam' : 'Nový zoznam'
  const titleRef = useRef<HTMLHeadingElement>(null)
  const inputId = useId()

  return (
    <Dialog.Root
      open
      initialFocusEl={() => titleRef.current}
      closeOnEscape={!pending}
      closeOnInteractOutside={!pending}
      onOpenChange={({ open }) => {
        if (!open && !pending) {
          onCancel()
        }
      }}
    >
      <Dialog.Backdrop
        pos="absolute"
        inset="0"
        w="full"
        h="full"
        zIndex="60"
        bg="rgba(28, 21, 16, 0.45)"
        backdropFilter="blur(2px)"
      />
      <Dialog.Positioner
        pos="absolute"
        inset="0"
        w="full"
        h="full"
        zIndex="60"
        display="flex"
        alignItems="center"
        justifyContent="center"
        padding="12px"
      >
        <Dialog.Content
          w="full"
          maxW="382px"
          maxH="calc(100dvh - 24px)"
          margin="0"
          bg="bg.panel"
          borderRadius="18px"
          boxShadow="md"
        >
          <chakra.form
            onSubmit={handleSubmit}
            minH="0"
            overflowY="auto"
            display="flex"
            flexDirection="column"
            gap="10px"
            padding="16px"
            borderRadius="inherit"
          >
            <Box
              display="flex"
              alignItems="center"
              justifyContent="space-between"
              gap="12px"
            >
              <Dialog.Title
                ref={titleRef}
                tabIndex={-1}
                outline="none"
                fontWeight="900"
                fontSize="19px"
                color="fg"
              >
                {title}
              </Dialog.Title>
              <Dialog.CloseTrigger asChild position="static">
                <Button
                  type="button"
                  disabled={pending}
                  aria-label="Zatvoriť"
                  minW="44px"
                  h="44px"
                  p="0"
                  bg="bg.muted"
                  color="fg"
                  borderRadius="10px"
                >
                  <X size={18} />
                </Button>
              </Dialog.CloseTrigger>
            </Box>

            <chakra.label htmlFor={inputId} fontWeight="800" mb="-5px">
              Názov zoznamu
            </chakra.label>
            <Input
              id={inputId}
              type="text"
              value={draft.name}
              placeholder="Napr. Týždenný nákup"
              disabled={pending}
              onChange={handleNameChange}
              h="48px"
              flexShrink="0"
              fontSize="16px"
              fontWeight="600"
              bg="bg.panel"
              border="1px solid"
              borderColor="border"
              borderRadius="10px"
              color="fg"
              _focus={{ borderColor: 'terracotta.solid' }}
            />
            <ListAppearanceFields
              color={draft.color}
              icon={draft.icon}
              pending={pending}
              selectColor={selectColor}
              selectIcon={selectIcon}
            />
            {error && (
              <Box
                as="p"
                role="alert"
                padding="10px 14px"
                bg="red.subtle"
                borderRadius="10px"
                fontSize="14px"
                fontWeight="700"
                color="red.solid"
              >
                Niečo sa pokazilo. Skúste to znova.
              </Box>
            )}
            <Button
              type="submit"
              disabled={submitDisabled}
              flexShrink="0"
              w="full"
              minH="48px"
              fontWeight="800"
              fontSize="16px"
              color="white"
              bg="terracotta.emphasized"
              borderRadius="12px"
              _hover={{ bg: 'terracotta.solid' }}
            >
              {initialDetails ? 'Uložiť' : 'Vytvoriť'}
            </Button>
          </chakra.form>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  )
}
