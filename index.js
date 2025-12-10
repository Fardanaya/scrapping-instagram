const puppeteer = require('puppeteer');
const dotenv = require('dotenv');
const fs = require('fs');

dotenv.config();

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    await page.goto('https://instagram.com/accounts/login/');
    await page.waitForSelector('input[name="username"]');
    await page.type('input[name="username"]', process.env.email);
    await page.type('input[name="password"]', process.env.password);
    await page.click('button[type="submit"]');
    await page.waitForNavigation();
    await page.goto('https://www.instagram.com/explore/tags/itats/');

    await page.waitForSelector('a[href^="/p/"]');

    let usernames = [];
    let descriptions = [];
    let jam = [];
    let comments = [];

    await page.click('a[href^="/p/"]');

    for (let i = 0; i < 30; i++) {
        console.log(`Navigating to post ${i + 1}`);
        await page.waitForSelector('div.xuxw1ft > span:nth-child(1)');
        usernames.push(await page.$eval('div.xuxw1ft > span:nth-child(1)', el => el.innerText));
        console.log('username berhasil diambil');

        try {
            await page.waitForSelector('h1._ap3a', { timeout: 3000 });
            const description = await page.$eval('h1._ap3a', el => el.innerText);
            descriptions.push(description);
            console.log('deskripsi berhasil diambil');
        } catch (error) {
            console.log('Tidak bisa mengambil deskripsi:', error.message);
            descriptions.push('');
        }

        try {
            await page.waitForSelector('._a9zn > div:nth-child(2) > div:nth-child(3) > span:nth-child(1) > time:nth-child(1)', { timeout: 3000 });
            const time = await page.$eval('._a9zn > div:nth-child(2) > div:nth-child(3) > span:nth-child(1) > time:nth-child(1)', el => el.getAttribute('datetime'));
            jam.push(time);
            console.log('waktu berhasil diambil');
        } catch (error) {
            console.log('Tidak bisa mengambil waktu posting:', error.message);
            jam.push('');
        }

        try {
            await page.waitForSelector('ul._a9ym', { timeout: 3000 });
            const postComments = await page.evaluate(() => {
                const commentElements = document.querySelectorAll('ul._a9ym div._a9zr');
                const commentsData = [];

                commentElements.forEach(comment => {
                    try {
                        const usernameElement = comment.querySelector('h3 a');
                        const username = usernameElement ? usernameElement.textContent.trim() : '';

                        const commentTextElement = comment.querySelector('span._ap3a');
                        const commentText = commentTextElement ? commentTextElement.textContent.trim() : '';

                        const timeElement = comment.querySelector('time');
                        const commentTime = timeElement ? timeElement.getAttribute('datetime') : '';

                        if (username && commentText) {
                            commentsData.push({
                                username: username,
                                comment: commentText,
                                time: commentTime
                            });
                        }
                    } catch (e) {
                        console.log('Error parsing comment:', e);
                    }
                });

                return commentsData;
            });

            comments.push(postComments);
            console.log(`Berhasil mengambil ${postComments.length} komentar`);

        } catch (error) {
            console.log('Tidak bisa mengambil komentar:', error.message);
            comments.push([]);
        }

        try {
            await page.waitForSelector('._aaqg > button:nth-child(1)');
            await page.click('._aaqg > button:nth-child(1)');
        } catch (error) {
            console.log('No more username to navigate or an error occurred:', error);
            break;
        }
    }

    console.log(usernames);
    console.log(descriptions);
    console.log(jam);
    console.log(comments);

    const data = {
        scrapedAt: new Date().toISOString(),
        totalPosts: usernames.length,
        posts: usernames.map((username, index) => ({
            postNumber: index + 1,
            username: username,
            description: descriptions[index] || '',
            postTime: jam[index] || '',
            comments: comments[index] || []
        }))
    };

    fs.writeFileSync('instagram_data.json', JSON.stringify(data, null, 2));
    console.log('✅ Data disimpan ke instagram_data.json');

    let csvContent = 'No,Username,Deskripsi,Waktu Posting,Jumlah Komentar\n';

    usernames.forEach((username, index) => {
        const escapedDesc = (descriptions[index] || '').replace(/"/g, '""').replace(/\n/g, ' ');
        const escapedUsername = username.replace(/"/g, '""');

        csvContent += `${index + 1},"${escapedUsername}","${escapedDesc}","${jam[index] || ''}",${comments[index]?.length || 0}\n`;
    });

    fs.writeFileSync('instagram_data.csv', csvContent);
    console.log('✅ Data disimpan ke instagram_data.csv');

    let commentsCsv = 'No Post,Username Post,No Komentar,Username Komentar,Komentar,Waktu Komentar\n';

    usernames.forEach((username, postIndex) => {
        const postComments = comments[postIndex] || [];

        if (postComments.length > 0) {
            postComments.forEach((comment, commentIndex) => {
                const escapedComment = comment.comment.replace(/"/g, '""').replace(/\n/g, ' ');
                const escapedCommentUser = comment.username.replace(/"/g, '""');

                commentsCsv += `${postIndex + 1},"${username}",${commentIndex + 1},"${escapedCommentUser}","${escapedComment}","${comment.time || ''}"\n`;
            });
        } else {
            commentsCsv += `${postIndex + 1},"${username}",-,-,"Tidak ada komentar",-\n`;
        }
    });

    fs.writeFileSync('instagram_comments.csv', commentsCsv);
    console.log('✅ Detail komentar disimpan ke instagram_comments.csv');

    console.log('\n📊 RINGKASAN DATA:');
    console.log(`Total posting: ${usernames.length}`);
    console.log(`Total komentar: ${comments.reduce((total, postComments) => total + (postComments?.length || 0), 0)}`);
    console.log(`File tersimpan: instagram_data.json, instagram_data.csv, instagram_comments.csv`);

    await browser.close();
})();
