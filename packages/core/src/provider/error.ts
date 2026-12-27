import { APICallError } from "@ai-sdk/provider"

export class ResponseStreamError extends APICallError {
  constructor(message: string, options?: ErrorOptions) {
    super({
      message,
      cause: options?.cause,
      url: "",
      requestBodyValues: undefined,
      isRetryable: true,
    })
  }
}

export * as ProviderError from "./error"
