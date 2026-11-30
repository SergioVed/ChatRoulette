import {afterAll, beforeAll, beforeEach, describe, expect, it} from "@jest/globals";
import {AuthService} from "../../src/auth/auth.service";
import {User} from "../../src/users/user.entity";
import {Test, TestingModule} from "@nestjs/testing";
import {getRepositoryToken, TypeOrmModule} from "@nestjs/typeorm";
import { JwtModule, JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import {UsersService} from "../../src/users/users.service";
import {UserSkill} from "../../src/user-skills/user-skill.entity";
import {Skill} from "../../src/skills/skill.entity";
import {verify} from "argon2";
import {UnauthorizedException} from "@nestjs/common";


describe('Auth Integration', () => {
    let service: AuthService
    let jwtService: JwtService
    let userRepository: Repository<User>
    let module: TestingModule
    let dataSource: DataSource;

    beforeAll(async () => {
        module = await Test.createTestingModule({
            imports: [
                JwtModule.register({
                    secret: 'integration-test-secret',
                    signOptions: {
                        expiresIn: '1h'
                    }
                }),
                TypeOrmModule.forRoot({
                    type: 'postgres',
                    host: 'localhost',
                    port: 5434,
                    username: 'test',
                    password: 'test',
                    database: 'chatroulette_test',
                    entities: [User, UserSkill, Skill],
                    synchronize: false,
                    migrations: [__dirname + '/../../src/migrations/*{.js,.ts}'],
                }),

                TypeOrmModule.forFeature([User, UserSkill, Skill])
            ],
            providers: [
                AuthService,
                UsersService
            ],
        }).compile()
        await module.init()

        dataSource = module.get(DataSource);
        service = module.get(AuthService);
        jwtService = module.get(JwtService);
        userRepository = module.get(getRepositoryToken(User));

        await dataSource.runMigrations()
    })

    beforeEach(async () => {
        await dataSource.query(
            'TRUNCATE TABLE "users", "skills" RESTART IDENTITY CASCADE'
        );
    });

    afterAll(() => {
        module.close()
    })


    describe('Auth operations', () => {
        const credentials = {
            name: 'test',
            email: 'test@gmai.com',
            password: 'testPassword'
        }

        it('Should allow registered user to login', async () => {
            const registrationResult = await service.register(credentials)
            const registrationPayload = jwtService.verify(registrationResult.accessToken)

            const savedUser = await userRepository.findOneBy({
                id: registrationPayload.sub
            })

            expect(savedUser).not.toBeNull()

            const loginResult = await service.login(credentials)
            const loginPayload = await jwtService.verifyAsync(loginResult.accessToken)

            expect(loginPayload.sub).toBe(savedUser?.id)
        })

        it('Should store correct hashed password', async () => {
            const registrationResult = await service.register(credentials)
            const savedUser = await userRepository.findOne({
                where: {
                    email: credentials.email
                }, select: {
                    passwordHash: true
                }
            });

            expect(savedUser).not.toBeNull();
            expect(savedUser?.passwordHash).toBeDefined();
            expect(savedUser?.passwordHash).not.toBe(credentials.password);


            const isValid = await verify(
                savedUser!.passwordHash!,
                credentials.password
            );

            expect(isValid).toBe(true);
        })

        it('Should reject login with incorrect password', async () => {
            await service.register(credentials)

            await expect(
                service.login({...credentials, password: 'testIncorrect'})
            ).rejects.toThrow(UnauthorizedException);
        })
    })

})