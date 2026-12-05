import {
    BadRequestException,
    Body,
    Controller,
    Get,
    Post,
    Req, UnprocessableEntityException,
    UploadedFile,
    UseGuards,
    UseInterceptors
} from '@nestjs/common';
import {AISummaryService} from "./AISummary.service";
import {FileInterceptor} from "@nestjs/platform-express";
import type {Express} from "express";
import {AuthenticatedRequest, JwtAuthGuard} from "../auth/jwt-auth.guard";
import {CreateSummaryDto} from "./dto/create-summary.dto";

@Controller('AISummary')
export class AISummaryController {

    constructor(private service: AISummaryService) {}

    @UseGuards(JwtAuthGuard)
    @Post()
    @UseInterceptors(FileInterceptor('audio'))
    public async summarize (
        @UploadedFile() file: Express.Multer.File,
        @Body() dto: CreateSummaryDto,
        @Req() req: AuthenticatedRequest
    ) {
        await this.service.requireParticipant(dto.callId, req.user.id);

        if (!file || file.size === 0) {
            throw new BadRequestException('A non-empty audio file is required');
        }

        const transcription = await this.service.generateTranscription(file)

        const words = transcription.trim().split(/\s+/).filter(Boolean);
        if (words.length < 60) {
            throw new UnprocessableEntityException(
                'The recording contains too little speech to summarize',
            );
        }

        const text = await this.service.summarize(transcription)
        return this.service.save(text, dto.callId);
    }

    @UseGuards(JwtAuthGuard)
    @Get()
    public async getAllPerUser (
        @Req() req: AuthenticatedRequest
    ) {
        return this.service.getAllPerUser(req.user.id);
    }
}
