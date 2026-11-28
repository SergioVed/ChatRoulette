import {afterAll, afterEach, beforeAll, describe, expect, it} from "@jest/globals";
import {INestApplication} from "@nestjs/common";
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

        app = module.createNestApplication();
        app.useWebSocketAdapter(new WsAdapter(app))

        dataSource = app.get(DataSource);

        // Verify that this is your isolated test database
        if (dataSource.options.database !== 'chatroulette_test') {
            throw new Error('Not connected to test database');
        }

        await dataSource.runMigrations();

        await app.init();
    })

    afterAll(async () => {
        await app?.close();
    })

    afterEach(async () => {
        await dataSource.query(`
            TRUNCATE TABLE "users", "skills"
            RESTART IDENTITY CASCADE
        `)
    })

    describe('Auth operations', () => {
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


            expect(response.body.accessToken).toBeDefined()
        })

    })
})