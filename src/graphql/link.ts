import { ApolloLink, HttpLink } from '@apollo/client'
import { RemoveTypenameFromVariablesLink } from '@apollo/client/link/remove-typename'

export const createLink = (terminating: ApolloLink) =>
  ApolloLink.from([new RemoveTypenameFromVariablesLink(), terminating])

export const createHttpLink = (uri: string) => createLink(new HttpLink({ uri }))
