import {afterAll, afterEach, beforeAll, describe, expect, it} from "@jest/globals";
import {INestApplication, ValidationPipe} from "@nestjs/common";
import {Test} from "@nestjs/testing";
import {AppModule} from "../../src/app.module";
import {WsAdapter} from '@nestjs/platform-ws';
import WebSocket from "ws";
import {DataSource} from "typeorm";
import request from "supertest";
import {ErrorCode, EventType} from "../../src/chat/types";
import {Skill} from "../../src/skills/skill.entity";
import {UserSkillRole} from "../../src/user-skills/types";
import {async} from "rxjs";

describe('ChatE2E', () => {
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
        app.useGlobalPipes(new ValidationPipe());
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

    function connectClient (): Promise<WebSocket> {
        const client: WebSocket = new WebSocket('ws://localhost:4321')

        return new Promise<WebSocket>((resolve, reject) => {
            client.once('open', () => {
                return resolve(client);
            })

            client.once('error', (error) => {
                return reject(error);
            })
        })
    }

    async function authenticateClient (client: WebSocket, token: string): Promise<void> {
        const responsePromise = receiveMessage(
            client,
            EventType.AUTHENTICATED
        );

        client.send(JSON.stringify({
            event: EventType.AUTHENTICATE,
            data: {
                accessToken: token
            }
        }));
        await responsePromise
    }

    function receiveMessage (client: WebSocket, event: EventType): Promise<unknown> {
        return new Promise<unknown>((resolve, reject) => {
            client.on('message', (message) => {
                try {
                    const data = JSON.parse(message.toString())
                    console.log(data)
                    if (data.event === event) {
                        resolve(data)
                    }
                } catch (error) {
                    reject(error);
                }
            })
        })
    }

    async function assignSkill (skillId: string, token: string, role: UserSkillRole) {
        return request(app.getHttpServer())
            .post('/user-skills')
            .set('Authorization', `Bearer ${token}`)
            .send({skills: [{skillId, role}]});
    }

    async function seedSkill (name: string) {
        return await app.get(DataSource).getRepository(Skill).save({name, icon: null})
    }

    async function registerUser (credentials: {name: string, email: string, password: string}) {

        const registerResponse = await request(app.getHttpServer())
            .post('/auth/register')
            .send(credentials)
            .expect(201);

        return registerResponse.body.accessToken
    }

    async function createMatchedClients(credentials: {name: string, email: string, password: string}) {
        const user1Token = await registerUser(credentials);

        const user2Token = await registerUser({
            ...credentials,
            name: 'test1',
            email: 'test1@gmail.com'
        });

        const skill = await seedSkill('test1');

        await assignSkill(skill.id, user1Token, UserSkillRole.STUDENT);
        await assignSkill(skill.id, user2Token, UserSkillRole.TEACHER);

        const client1 = await connectClient();
        const client2 = await connectClient();

        await authenticateClient(client1, user1Token);
        await authenticateClient(client2, user2Token);

        const match1 = receiveMessage(client1, EventType.MATCHED);
        const match2 = receiveMessage(client2, EventType.MATCHED);

        client1.send(JSON.stringify({
            event: EventType.FIND_PARTNER,
            data: {
                skillId: skill.id
            }
        }));

        client2.send(JSON.stringify({
            event: EventType.FIND_PARTNER,
            data: {
                skillId: skill.id
            }
        }));

        const [response1, response2] = await Promise.all([match1, match2]);

        return {
            client1,
            client2,
            response1,
            response2,
            skill
        };
    }

    describe('Websocket connection', () => {

        const credentials = {
            name: 'test',
            email: 'test@gmail.com',
            password: 'testPassword'
        }

        it('Should connect to the WebSocket server', async () => {
            const client = await connectClient()

            try {
                expect(client.readyState).toBe(WebSocket.OPEN)
            } finally {
                client.terminate()
            }
        })

        it('Should authenticate a client with a valid token', async () => {
            const accessToken = await registerUser(credentials)
            const client = await connectClient()

            try {
                client.send(JSON.stringify({
                    event: EventType.AUTHENTICATE,
                    data: {
                        accessToken
                    }
                }))

                const response = await receiveMessage(client, EventType.AUTHENTICATED);

                expect(response).toMatchObject({
                    event: EventType.AUTHENTICATED
                })
            } finally {
                client.terminate()
            }
        })

        it ('Should reject authentication with an invalid token', async () => {
            const client = await connectClient()

            try {
                client.send(JSON.stringify({
                    event: EventType.AUTHENTICATE,
                    data: {
                        accessToken: "invalidAccessToken"
                    }
                }))

                const response = await receiveMessage(client, EventType.ERROR);

                expect(response).toMatchObject({
                    event: EventType.ERROR,
                    data: {
                        code: ErrorCode.AUTH_REQUIRED
                    }
                })
            } finally {
                client.terminate()
            }
        })
    })

    describe('Matchmaking', () => {

        const credentials = {
            name: 'test',
            email: 'test@gmail.com',
            password: 'testPassword'
        }

        it('Should reject matchmaking for an unauthenticated client', async () => {
            const client = await connectClient()

            try {
                client.send(JSON.stringify({
                    event: EventType.FIND_PARTNER,
                    data: {
                        accessToken: "invalidAccessToken"
                    }
                }))

                const response = await receiveMessage(client, EventType.ERROR);

                expect(response).toMatchObject({
                    event: EventType.ERROR,
                    data: {
                        code: ErrorCode.AUTH_REQUIRED
                    }
                })
            } finally {
                client.terminate()
            }
        })

        it('Should match two users with the same skill and opposite roles', async () => {
            const {
                client1,
                client2,
                response1,
                response2,
                skill
            } = await createMatchedClients(credentials)

            try {
                expect(response1).toMatchObject({
                    event: EventType.MATCHED,
                    data: {
                        callId: expect.any(String),
                        skillName: skill.name,
                        userName: 'test1',
                        initiator: expect.any(Boolean),
                    },
                })

                expect(response2).toMatchObject({
                    event: EventType.MATCHED,
                    data: {
                        callId: expect.any(String),
                        skillName: skill.name,
                        userName: credentials.name,
                        initiator: expect.any(Boolean),
                    },
                })
            } finally {
                client1.terminate()
                client2.terminate()
            }
        })

        it('Should notify the partner when a call ends', async () => {
            const {
                client1,
                client2,
            } = await createMatchedClients(credentials)

            try {
                const partnerResponse = receiveMessage(client2, EventType.END_CALL);

                client1.send(JSON.stringify({
                    event: EventType.END_CALL,
                    data: {
                        initiator: true
                    }
                }))

                expect(await partnerResponse).toMatchObject({
                    event: EventType.END_CALL,
                    data: {
                        initiator: expect.any(Boolean)
                    }
                })
            } finally {
                client1.terminate()
                client2.terminate()
            }
        })

        it('Should notify the partner when a client disconnects', async () => {
            const {
                client1,
                client2,
            } = await createMatchedClients(credentials)

            try {
                const response = receiveMessage(client2, EventType.END_CALL);

                client1.terminate()

                expect(await response).toMatchObject({
                    event: EventType.END_CALL,
                    data: {
                        initiator: expect.any(Boolean)
                    }
                })
            } finally {
                client1.terminate()
                client2.terminate()
            }
        })
    })
})
