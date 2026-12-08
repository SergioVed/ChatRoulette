import { Message } from './message';
import { EventType } from '../types';

export class OfferAnswerMessage extends Message<{ description: unknown, callId: string }> {
  constructor(event: EventType.OFFER | EventType.ANSWER, description: unknown, callId: string) {
    super(event, { description, callId });
  }
}
