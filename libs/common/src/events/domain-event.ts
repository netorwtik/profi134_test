export interface DomainEvent<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> {
  id: string;
  type: string;
  payload: TPayload;
  occurredAt: string;
}
