import { IsInt, IsNotEmpty, IsObject, Min } from 'class-validator';

export class WebRTCOfferDto {
  @IsInt()
  @Min(1)
  receiverId: number;

  @IsObject()
  @IsNotEmpty()
  offer: {
    type: 'offer';
    sdp: string;
  };
}
