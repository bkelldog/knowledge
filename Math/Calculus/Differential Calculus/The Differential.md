See [[The Integral]].

# Partial Differentiation
Suppose we have a function dependent on multiple variables, $u=f(x, y, z)$. To take the derivative of this function, we must focus on a single variable at a time and hold the rest constant, which will result in a *partial derivative*. We call it 'partial' because taking the function's derivative with respect to one variable does not give a full picture of the function's full derivative with respect to each variable. 

>A partial derivative of a function of several variables is the ordinary derivative with respect to one of the variables when all the rest are held constant.[^1]

So let us suppose the expression of $f$ to be some function of three variables,
$$
u=f(x, y, z)=x^3+xy+xz^2
$$
Then, if we wanted to take the partial derivative of $f$ with respect to, say, $x$, we must treat $y$ and $z$ as constant values. But once we make that assumption, we proceed with the derivative as normal,
$$
\frac{\partial f(x, y, z)}{\partial x}=3x^2+y+z^2
$$
And if we wanted to take the partial derivative of $f$ with respect to another variable, perhaps $z$, we would hold $x$ and $y$ constant, like so,
$$
\frac{\partial f(x, y, z)}{\partial z}=2xz
$$

# References

[^1]: *Advanced Calculus* by David Widder, pg. 2, 2nd edition from 1989.