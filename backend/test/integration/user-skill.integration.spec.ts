import {afterAll, beforeAll, beforeEach, describe, expect, it} from '@jest/globals';
import {Test, TestingModule} from "@nestjs/testing";
import {DataSource, Repository} from "typeorm";
import {User} from "../../src/users/user.entity";
import {getRepositoryToken, TypeOrmModule} from "@nestjs/typeorm";
import {UserSkill} from "../../src/user-skills/user-skill.entity";
import {Skill} from "../../src/skills/skill.entity";
import {UserSkillsService} from "../../src/user-skills/user-skills.service";
import {UserSkillRole} from "../../src/user-skills/types";
import {randomUUID, UUID} from "node:crypto";
import {SkillsService} from "../../src/skills/skills.service";
import {UsersService} from "../../src/users/users.service";


describe('UserSkillsService Integration', () => {

    let module: TestingModule
    let service: UserSkillsService
    let userRepository: Repository<User>;
    let skillRepository: Repository<Skill>;
    let repository: Repository<UserSkill>;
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

                TypeOrmModule.forFeature([UserSkill, User, Skill])
            ],
            providers: [
                UserSkillsService,
                SkillsService,
                UsersService
            ],
        }).compile()

        await module.init()

        service = module.get(UserSkillsService)
        repository = module.get(getRepositoryToken(UserSkill))
        skillRepository = module.get(getRepositoryToken(Skill))
        userRepository = module.get(getRepositoryToken(User))
        dataSource = module.get(DataSource)

        await dataSource.runMigrations()
    })

    beforeEach(async () => {
        await dataSource.query(
            'TRUNCATE TABLE "users", "skills" RESTART IDENTITY CASCADE'
        );
    });

    afterAll(async () => {
        await module.close();
    });


    describe('Skill operations', () => {

        it('Relation between skill and user is persisted after assigning skill to user', async () => {
            // Arrange
            const user = await userRepository.save({
                name: 'test',
                email: 'test@gmail.com',
                passwordHash: 'passwordHash'
            })

            const skill = await skillRepository.save({
                name: 'test',
                icon: 'test'
            })

            // Act
            const result = await service.create(user.id, {skills: [
                {
                    skillId: skill.id as UUID,
                    role: UserSkillRole.STUDENT
                }
            ]})

            // Assert
            expect(result.addedSkills).toHaveLength(1);

            const assignment = await repository.findOneBy({
                userId: user.id,
                skillId: skill.id
            });
            expect(assignment?.role).toBe(UserSkillRole.STUDENT);
        })
    })

    it('Verify relation of skills to particular user', async () => {
        // Arrange
        const user1 = await userRepository.save({
            name: 'test1',
            email: 'tes1@gmail.com',
            passwordHash: 'passwordHash'
        })

        const skill1 = await skillRepository.save({
            name: 'test1',
            icon: 'test1'
        })

        // Act
        await service.create(user1.id, {skills: [
            {
                skillId: skill1.id as UUID,
                role: UserSkillRole.STUDENT
            }
        ]})

        const skills = await service.findAll(user1.id);

        // Assert
        expect(skills).toHaveLength(1);
        expect(skills[0].skillId).toBe(skill1.id);
        expect(skills[0].role).toBe(UserSkillRole.STUDENT);
        expect(skills[0].userId).toBe(user1.id);
    })

    it('Should throw if transaction did not worked', async () => {
        const user = await userRepository.save({
            name: 'test1',
            email: 'tes1@gmail.com',
            passwordHash: 'passwordHash'
        })

        const skill = await skillRepository.save({
            name: 'test1',
            icon: 'test1'
        })

        const fakeSkill = {
            skillId: randomUUID(),
            role: UserSkillRole.TEACHER
        }

        await expect(service.create(user.id, {
            skills: [
                {
                    skillId: skill.id as UUID,
                    role: UserSkillRole.STUDENT
                }, {
                    skillId: fakeSkill.skillId,
                    role: UserSkillRole.STUDENT
                }
            ]
        })).rejects.toThrow()

        expect(await repository.countBy({
            userId: user.id
        })).toBe(0);

        const updatedUser = await userRepository.findOneBy({
            id: user.id
        });
        expect(updatedUser?.onboardingCompleted).toBe(false);
    })
})
