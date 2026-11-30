import {afterAll, afterEach, beforeAll, describe, expect, it} from '@jest/globals';
import {INestApplication, ValidationPipe} from '@nestjs/common';
import {WsAdapter} from '@nestjs/platform-ws';
import {Test} from '@nestjs/testing';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {DataSource} from 'typeorm';
import {AppModule} from '../../src/app.module';
import {Skill} from '../../src/skills/skill.entity';
import {UserSkillRole} from '../../src/user-skills/types';

describe('UserSkillsE2E', () => {
    let app: INestApplication;
    let dataSource: DataSource | undefined;

    beforeAll(async () => {
        const module = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = module.createNestApplication({ logger: false });
        app.useWebSocketAdapter(new WsAdapter(app));
        app.useGlobalPipes(new ValidationPipe());

        const connection = app.get(DataSource);
        if (connection.options.database !== 'chatroulette_test') {
            throw new Error('Not connected to test database');
        }

        await connection.runMigrations();
        dataSource = connection;
        await app.init();
    });

    afterEach(async () => {
        await dataSource?.query('TRUNCATE TABLE "users", "skills" RESTART IDENTITY CASCADE');
    });

    afterAll(async () => {
        await app?.close();
    });

    function seedSkill(name: string): Promise<Skill> {
        return app.get(DataSource).getRepository(Skill).save({name, icon: null});
    }

    function authMe(token: string) {
        return request(app.getHttpServer())
            .post('/auth/auth-me')
            .set('Authorization', `Bearer ${token}`)
            .expect(201);
    }

    async function registerUser(name: string) {
        const {body} = await request(app.getHttpServer())
            .post('/auth/register')
            .send({name, email: `${name}@example.com`, password: 'testPassword'})
            .expect(201);

        const token: string = body.accessToken;
        const profile = await authMe(token);
        const userId: string = profile.body.userId;
        return {token, userId};
    }

    function assignSkill(token: string, skillId: string, role: UserSkillRole) {
        return request(app.getHttpServer())
            .post('/user-skills')
            .set('Authorization', `Bearer ${token}`)
            .send({skills: [{skillId, role}]});
    }

    function listAssignments(token: string) {
        return request(app.getHttpServer())
            .get('/user-skills')
            .set('Authorization', `Bearer ${token}`)
            .expect(200);
    }

    it('Should return a list of available skills', async () => {
        const firstSkill = await seedSkill('TypeScript');
        const secondSkill = await seedSkill('PostgreSQL');

        const {body} = await request(app.getHttpServer())
            .get('/skills')
            .expect(200);

        expect(body).toEqual(expect.arrayContaining([
            expect.objectContaining({id: firstSkill.id, name: firstSkill.name}),
            expect.objectContaining({id: secondSkill.id, name: secondSkill.name}),
        ]));
    });

    it('Should assign skills to an authenticated user', async () => {
        const {token, userId} = await registerUser('student');
        const skill = await seedSkill('TypeScript');

        const {body} = await assignSkill(token, skill.id, UserSkillRole.STUDENT).expect(201);

        expect(body.addedSkills).toEqual([
            expect.objectContaining({userId, skillId: skill.id, role: UserSkillRole.STUDENT}),
        ]);
    });

    it('Should return skills assigned to the authenticated user', async () => {
        const {token, userId} = await registerUser('student');
        const skill = await seedSkill('TypeScript');
        await assignSkill(token, skill.id, UserSkillRole.STUDENT).expect(201);

        const {body} = await listAssignments(token);

        expect(body).toEqual([
            expect.objectContaining({
                userId,
                skillId: skill.id,
                role: UserSkillRole.STUDENT,
                skill: expect.objectContaining({id: skill.id, name: skill.name}),
            }),
        ]);
    });

    it('Should reject skill assignment without an access token', async () => {
        const skill = await seedSkill('TypeScript');

        await request(app.getHttpServer())
            .post('/user-skills')
            .send({skills: [{skillId: skill.id, role: UserSkillRole.STUDENT}]})
            .expect(401);
    });

    it('Should reject assignment of a non-existent skill', async () => {
        const {token} = await registerUser('student');

        // PostgreSQL rejects the unknown skill ID and the API currently returns 500.
        await assignSkill(token, randomUUID(), UserSkillRole.STUDENT).expect(500);

        const {body} = await listAssignments(token);
        expect(body).toEqual([]);
    });

    it('Should not return skills belonging to another user', async () => {
        const firstUser = await registerUser('teacher');
        const secondUser = await registerUser('student');
        const firstSkill = await seedSkill('TypeScript');
        const secondSkill = await seedSkill('PostgreSQL');
        await assignSkill(firstUser.token, firstSkill.id, UserSkillRole.TEACHER).expect(201);
        await assignSkill(secondUser.token, secondSkill.id, UserSkillRole.STUDENT).expect(201);

        const {body} = await listAssignments(secondUser.token);

        expect(body).toEqual([
            expect.objectContaining({
                userId: secondUser.userId,
                skillId: secondSkill.id,
                role: UserSkillRole.STUDENT,
            }),
        ]);
    });

    it('Should complete user onboarding after assigning skills', async () => {
        const {token} = await registerUser('student');
        const skill = await seedSkill('TypeScript');

        const beforeAssignment = await authMe(token);
        expect(beforeAssignment.body.onBoardingCompleted).toBe(false);

        await assignSkill(token, skill.id, UserSkillRole.STUDENT).expect(201);

        const afterAssignment = await authMe(token);
        expect(afterAssignment.body.onBoardingCompleted).toBe(true);
    });
});
