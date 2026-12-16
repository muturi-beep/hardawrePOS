import * as dns from "dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import "reflect-metadata";
import {NestFactory} from "@nestjs/core";
import {ValidationPipe} from "@nestjs/common";
import {AppModule} from "./app.module";
async function bootstrap(){
  const app=await NestFactory.create(AppModule);
  app.setGlobalPrefix("api");                              // all routes start with /api
  app.enableCors({origin:"http://localhost:3000"});        // allow our Next.js app to call us
  app.useGlobalPipes(new ValidationPipe({whitelist:true})); // reject/strip unexpected input
  await app.listen(process.env.PORT||4000);
}
bootstrap();
