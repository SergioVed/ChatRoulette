import {afterAll, afterEach, beforeAll, beforeEach, describe, expect, it} from "@jest/globals";
import {INestApplication, ValidationPipe} from "@nestjs/common";
import {Test} from "@nestjs/testing";
import {AppModule} from "../../src/app.module";
import { WsAdapter } from '@nestjs/platform-ws';
import request from 'supertest';
import {DataSource} from "typeorm";

describe('AuthE2E', () => {
    let app: INestApplication
    let dataSource: DataSource

    beforeAll(async () => {
        const module = await Test.createTestingModule({
            imports: [AppModule],
        }).compile()

        app = module.createNestApplication({ logger: false });
        app.useWebSocketAdapter(new WsAdapter(app))

        dataSource = app.get(DataSource);

        // Verify that this is your isolated test database
        if (dataSource.options.database !== 'chatroulette_test') {
            throw new Error('Not connected to test database');
        }

        await dataSource.runMigrations();
        app.useGlobalPipes(new ValidationPipe());
        await app.init();
    })

    afterAll(async () => {
        await app?.close();
    })

    beforeEach(async () => {
        await dataSource.query(`
            TRUNCATE TABLE "users", "skills", "user_skills"
            RESTART IDENTITY CASCADE
        `)
    })

    describe('Registration operations', () => {
        const credentials = {
            name: 'test',
            email: 'test@gmail.com',
            password: 'testPassword'
        }

        it('Registration through http', async () => {
            const response = await request(app.getHttpServer())
                .post('/auth/register')
                .send(credentials)
                .expect(201)


            expect(typeof response.body.accessToken).toBe('string');
            expect(response.body.accessToken.length).toBeGreaterThan(0);
        })

        it('Should reject registration with an existing email', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .send(credentials)
                .expect(201)

            await request(app.getHttpServer())
                .post('/auth/register')
                .send(credentials)
                .expect(409)
        })

        it('Should reject registration with an invalid email', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({...credentials, email: "incorrectEmail"})
                .expect(400)
        })

        it('Should reject registration with a password shorter than 8 characters', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({...credentials, password: 'short'})
                .expect(400)
        })

        it.each(['name', 'email', 'password'] as const)('Should reject registration without %s', async (field) => {
            const payload: Partial<typeof credentials> = {...credentials}
            delete payload[field]

            await request(app.getHttpServer())
                .post('/auth/register')
                .send(payload)
                .expect(400)
        })

    })

    describe('Login operations', () => {
        const credentials = {
            email: 'test@gmail.com',
            password: 'testPassword'
        }

        it('Should log in with valid credentials and return an access token', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({...credentials, name: 'test'})
                .expect(201)

            const response = await request(app.getHttpServer())
                .post('/auth/login')
                .send(credentials)
                .expect(200)

            expect(response.body.accessToken).toBeDefined()
        })

        it('Should reject login with an incorrect password', async () => {
            await request(app.getHttpServer())
                .post('/auth/register')
                .send({...credentials, name: 'test'})
                .expect(201)

            await request(app.getHttpServer())
                .post('/auth/login')
                .send({...credentials, password: 'incorrectPassword'})
                .expect(401)
        })

        it('Should reject login with a non-existent email', async () => {
            await request(app.getHttpServer())
                .post('/auth/login')
                .send({...credentials, email: 'unknown@example.com'})
                .expect(401)
        })
    })

    describe('Authorization', () => {
        const credentials = {
            name: 'test',
            email: 'test@gmail.com',
            password: 'testPassword'
        }

        it('Should allow access to a protected endpoint with a valid token', async () => {
            const registerResponse = await request(app.getHttpServer())
                .post('/auth/register')
                .send({...credentials, name: 'test'})
                .expect(201)

            const token = registerResponse.body.accessToken

            const response = await request(app.getHttpServer())
                .post('/auth/auth-me')
                .set('Authorization', `Bearer ${token}`)
                .send()
                .expect(201)

            expect(response.body).toBeDefined()

            expect(response.body.onBoardingCompleted).toBe(false)
            expect(response.body.name).toBe(credentials.name)
        })

        it('Should reject access to a protected endpoint without a token', async () => {
            await request(app.getHttpServer())
                .post('/auth/auth-me')
                .expect(401)
        })

        it('Should reject access to a protected endpoint with an invalid token', async () => {
            await request(app.getHttpServer())
                .post('/auth/auth-me')
                .set('Authorization', 'Bearer invalid-token')
                .expect(401)
        })
    })
})
