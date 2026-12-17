import {
  subscriberSnippetGenerator,
  SubscriberSnippetGeneratorOptions,
} from "./snippet-generators/subscriber"

export type UseGenerateSnippet = {
  type: "subscriber"
  options: SubscriberSnippetGeneratorOptions
}

const generators: Record<
  UseGenerateSnippet["type"],
  (options: SubscriberSnippetGeneratorOptions) => string
> = {
  subscriber: subscriberSnippetGenerator,
}

export const useGenerateSnippet = ({ type, options }: UseGenerateSnippet) => {
  const snippet = generators[type](options)

  return {
    snippet,
  }
}
