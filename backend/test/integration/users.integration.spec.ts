import { Test, TestingModule } from '@nestjs/testing';
import {getRepositoryToken, TypeOrmModule} from '@nestjs/typeorm';
import { UsersService } from '../../src/users/users.service';
import { User } from '../../src/users/user.entity';
import {
    beforeAll, afterAll, describe, it, expect, beforeEach
} from '@jest/globals';
import {UserSkill} from "../../src/user-skills/user-skill.entity";
import {Skill} from "../../src/skills/skill.entity";
import {Repository, DataSource, QueryFailedError} from "typeorm";
import {randomUUID} from "node:crypto";


describe('UsersService Integration', () => {

    let module: TestingModule
    let service: UsersService
    let repository: Repository<User>
    let dataSource: DataSource

    beforeAll(async () => {
        module = await Test.createTestingModule({
            imports: [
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

                TypeOrmModule.forFeature([User])
            ],
            providers: [UsersService],
        }).compile()



        await module.init()

        service = module.get(UsersService)
        repository = module.get(
            getRepositoryToken(User)
        )
        dataSource = module.get(DataSource)
        await dataSource.runMigrations()
    })

    beforeEach(async () => {
        await dataSource.query(
            'TRUNCATE TABLE "users" RESTART IDENTITY CASCADE'
        );
    });

    afterAll(async () => {
        await module.close();
    });

    describe('User operations', () => {
        const credentials = {
            name: 'test',
            email: "test@gmail.com",
            passwordHash: 'hashedPassword'
        }

        it('Should persist a newly created user', async () => {
            // Arrange

            // Act
            const user = await service.create(credentials.name, credentials.email, credentials.passwordHash)

            // Assert
            const savedUser = await repository.findOneBy({
                id: user.id
            });

            expect(savedUser).not.toBeNull();
            expect(savedUser?.id).toBeDefined();
            expect(savedUser?.name).toBe(credentials.name);
            expect(savedUser?.email).toBe(credentials.email);
        });

        it('Should find user by email', async () => {
            // Arrange
            const email = 'testemail@gmail.com'

            // Act
            const user = await service.create(credentials.name, email, credentials.passwordHash)

            const savedUser = await service.findByEmail(email)

            // Assert
            expect(savedUser).not.toBeNull()
            expect(savedUser?.email).toBe(email)
        })

        it('Should find user by id', async () => {
            const createdUser = await service.create(credentials.name, credentials.email, credentials.passwordHash)

            const foundUser = await service.getOne(createdUser.id)

            expect(foundUser).not.toBeNull();
            expect(foundUser?.id).toBe(createdUser.id);
            expect(foundUser?.email).toBe(credentials.email);
        })

        it('Should not allow duplicate emails', async () => {
            // Act
            await service.create(credentials.name, credentials.email, credentials.passwordHash)

            // Assert
            await expect(
                service.create(credentials.name, credentials.email, credentials.passwordHash)
            ).rejects.toMatchObject({
                driverError: {
                    code: '23505'
                }
            })

            expect(await repository.count()).toBe(1);
        })

        it('Should persist onBoarding status changes', async () => {
            // Act
            const createdUser = await service.create(credentials.name, credentials.email, credentials.passwordHash)
            expect(createdUser.onboardingCompleted).toBe(false);

            await service.completeOnBoarding(createdUser.id)
            const foundUser = await service.getOne(createdUser.id)

            // Assert
            expect(foundUser?.onboardingCompleted).toBeTruthy();
        })

        it('Should return null if no user found with specific email', async () => {
            await service.create(credentials.name, credentials.email, credentials.passwordHash)

            const foundUser = await service.findByEmail("someemail@gmail.com")

            expect(foundUser).toBeNull()
        })

        it('Should return null if no user found with specific id', async () => {
            await service.create(credentials.name, credentials.email, credentials.passwordHash)

            const foundUser = await service.getOne(randomUUID())

            expect(foundUser).toBeNull()
        })
    })

})