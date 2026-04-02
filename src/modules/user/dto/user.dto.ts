import { IsEmail, IsNotEmpty, IsString, Matches, MinLength } from "class-validator"

export class UserDto{
    @IsEmail()
    @IsNotEmpty()
    email:string

    @MinLength(6)
    @Matches(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&]).+$/,
        {
            message:
                'Password must contain at least 1 uppercase, 1 lowercase, 1 number, and 1 special character',
        },
    )
    password:string
}