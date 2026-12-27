
import fs from 'node:fs';
import path from 'node:path';

const sourceDir = 'public';
const outputDir = '_site';

// GitHub 저장소 이름 자동 인식
const repository = process.env.GITHUB_REPOSITORY;
const repoName = repository.split('/')[1];

if (!fs.existsSync(sourceDir)) {
  throw new Error('public 폴더를 찾을 수 없습니다.');
}

// 기존 배포 폴더 초기화
fs.rmSync(outputDir, { recursive: true, force: true });

// public 폴더를 배포 폴더로 복사
fs.cpSync(sourceDir, outputDir, { recursive: true });

// HTML, CSS, JS 파일의 경로 변환
function processDirectory(dir) {
  const files = fs.readdirSync(dir, { withFileTypes: true });

  for (const file of files) {
    const fullPath = path.join(dir, file.name);

    if (file.isDirectory()) {
      processDirectory(fullPath);
      continue;
    }

    const ext = path.extname(file.name).toLowerCase();

    if (!['.html', '.css', '.js'].includes(ext)) {
      continue;
    }

    let content = fs.readFileSync(fullPath, 'utf8');

    // /assets/ 및 /pubs_admin/ 절대경로에 저장소 경로 추가
    content = content.replace(
      /(^|[\s"'`(=])\/(assets|pubs_admin)\//g,
      `$1/${repoName}/$2/`
    );

    fs.writeFileSync(fullPath, content, 'utf8');
  }
}

processDirectory(outputDir);

console.log(`배포 준비 완료: ${repoName}`);
