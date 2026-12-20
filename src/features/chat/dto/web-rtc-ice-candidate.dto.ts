import { IsInt, IsNotEmpty, IsObject, Min } from 'class-validator';

export class WebRTCIceCandidateDto {
  @IsInt()
  @Min(1)
  receiverId: number;

  @IsObject()
  @IsNotEmpty()
  candidate: {
    candidate: string;
    sdpMid: string | null;
    sdpMLineIndex: number | null;
    usernameFragment?: string | null;
  };
}
