import { IsInt, IsNotEmpty, IsObject, Min } from 'class-validator';

export class WebRTCAnswerDto {
  @IsInt()
  @Min(1)
  receiverId: number;

  @IsObject()
  @IsNotEmpty()
  answer: {
    type: 'answer';
    sdp: string;
  };
}
