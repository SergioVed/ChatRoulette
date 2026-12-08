import { Message } from './message';
import { EventType } from '../types';

export class IceCandidateMessage extends Message<{ candidate: unknown, callId: string }> {
  constructor(candidate: unknown, callId: string) {
    super(EventType.ICE_CANDIDATE, { candidate, callId});
  }
}
