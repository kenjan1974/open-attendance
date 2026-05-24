import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { Announcement } from './entities/announcement.entity';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';
import { UpdateAnnouncementDto } from './dto/update-announcement.dto';

@Injectable()
export class AnnouncementsService {
  constructor(
    @InjectRepository(Announcement)
    private readonly repo: Repository<Announcement>,
  ) {}

  findPublished(): Promise<Announcement[]> {
    const now = new Date();
    return this.repo.find({
      where: [
        { isPublished: true, publishedAt: IsNull(), expiresAt: IsNull() },
        { isPublished: true, publishedAt: IsNull(), expiresAt: MoreThanOrEqual(now) },
        { isPublished: true, publishedAt: LessThanOrEqual(now), expiresAt: IsNull() },
        { isPublished: true, publishedAt: LessThanOrEqual(now), expiresAt: MoreThanOrEqual(now) },
      ],
      order: { publishedAt: 'DESC', createdAt: 'DESC' },
    });
  }

  findAllForManagement(): Promise<Announcement[]> {
    return this.repo.find({ order: { createdAt: 'DESC' } });
  }

  async create(dto: CreateAnnouncementDto): Promise<Announcement> {
    const announcement = this.repo.create(this.toEntityInput(dto));
    return this.repo.save(announcement);
  }

  async update(id: string, dto: UpdateAnnouncementDto): Promise<Announcement> {
    const announcement = await this.repo.findOne({ where: { id } });
    if (!announcement) throw new NotFoundException('公告不存在');

    Object.assign(announcement, this.toEntityInput(dto));
    return this.repo.save(announcement);
  }

  async remove(id: string): Promise<void> {
    const announcement = await this.repo.findOne({ where: { id } });
    if (!announcement) throw new NotFoundException('公告不存在');
    await this.repo.delete(id);
  }

  private toEntityInput(dto: CreateAnnouncementDto | UpdateAnnouncementDto): Partial<Announcement> {
    const input: Partial<Announcement> = {};
    if (dto.title !== undefined) input.title = dto.title;
    if (dto.content !== undefined) input.content = dto.content;
    if (dto.category !== undefined) input.category = dto.category || 'general';
    if (dto.isPublished !== undefined) input.isPublished = dto.isPublished;
    if (dto.publishedAt !== undefined) {
      input.publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : null;
    }
    if (dto.expiresAt !== undefined) {
      input.expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    }
    if (dto.isPublished === true && dto.publishedAt === undefined) {
      input.publishedAt = new Date();
    }
    return input;
  }
}
