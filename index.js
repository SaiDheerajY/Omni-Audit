const express = require('express');
const app = express();

app.use(express.json());
app.get('/',(req,res)=>{
    res.json({
        message : 'Hellow'
    });
});
let tasks = ["webdev","express","postgres"];
app.get('/tasks',(req,res)=>{
    console.log("Tasks route hit");
    res.json(tasks);
});
app.post('/tasks',(req,res)=>{
    console.log(req.body);
    const newTask = req.body.taskName;
    tasks.push(newTask);
    res.json({
        message : "new task added",
        NewTasks : tasks
    });
});
app.delete('/tasks/:id',(req,res)=>{

    const id = parseInt(req.params.id);

    tasks.splice(id,1);

    res.json({
        message:"Task deleted",
        tasks:tasks
    });

});

app.listen(3000,()=>{
    console.log("the server is running.")
});