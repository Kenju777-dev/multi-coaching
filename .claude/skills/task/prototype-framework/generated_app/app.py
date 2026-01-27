"""
| - プロトタイプアプリケーション
自動生成されたFlaskアプリケーション
"""
from flask import Flask, render_template, request, redirect, url_for, flash
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

app = Flask(__name__)
app.config['SECRET_KEY'] = 'prototype-secret-key'
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///prototype.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy(app)

# モデルをインポート
from models import *

# ナビゲーション用のエンティティリスト
NAV_ITEMS = [
    {'name': 'ユーザー', 'url': '/users'},
    {'name': '注文', 'url': '/orders'},
    {'name': '注文明細', 'url': '/order_details'},
    {'name': '商品', 'url': '/products'},
]

@app.context_processor
def inject_nav():
    return dict(nav_items=NAV_ITEMS, project_name="|")

@app.route('/')
def index():
    return render_template('index.html')


# ユーザーのCRUD
@app.route('/users')
def users_list():
    items = User.query.all()
    return render_template('users/list.html', items=items)

@app.route('/users/new', methods=['GET', 'POST'])
def users_new():
    if request.method == 'POST':
        item = User()
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.add(item)
        db.session.commit()
        flash('ユーザーを登録しました', 'success')
        return redirect(url_for('users_list'))
    return render_template('users/form.html', item=None)

@app.route('/users/<int:id>')
def users_detail(id):
    item = User.query.get_or_404(id)
    return render_template('users/detail.html', item=item)

@app.route('/users/<int:id>/edit', methods=['GET', 'POST'])
def users_edit(id):
    item = User.query.get_or_404(id)
    if request.method == 'POST':
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.commit()
        flash('ユーザーを更新しました', 'success')
        return redirect(url_for('users_detail', id=id))
    return render_template('users/form.html', item=item)

@app.route('/users/<int:id>/delete', methods=['POST'])
def users_delete(id):
    item = User.query.get_or_404(id)
    db.session.delete(item)
    db.session.commit()
    flash('ユーザーを削除しました', 'success')
    return redirect(url_for('users_list'))

# 注文のCRUD
@app.route('/orders')
def orders_list():
    items = Order.query.all()
    return render_template('orders/list.html', items=items)

@app.route('/orders/new', methods=['GET', 'POST'])
def orders_new():
    if request.method == 'POST':
        item = Order()
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.add(item)
        db.session.commit()
        flash('注文を登録しました', 'success')
        return redirect(url_for('orders_list'))
    return render_template('orders/form.html', item=None)

@app.route('/orders/<int:id>')
def orders_detail(id):
    item = Order.query.get_or_404(id)
    return render_template('orders/detail.html', item=item)

@app.route('/orders/<int:id>/edit', methods=['GET', 'POST'])
def orders_edit(id):
    item = Order.query.get_or_404(id)
    if request.method == 'POST':
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.commit()
        flash('注文を更新しました', 'success')
        return redirect(url_for('orders_detail', id=id))
    return render_template('orders/form.html', item=item)

@app.route('/orders/<int:id>/delete', methods=['POST'])
def orders_delete(id):
    item = Order.query.get_or_404(id)
    db.session.delete(item)
    db.session.commit()
    flash('注文を削除しました', 'success')
    return redirect(url_for('orders_list'))

# 注文明細のCRUD
@app.route('/order_details')
def order_details_list():
    items = OrderDetail.query.all()
    return render_template('order_details/list.html', items=items)

@app.route('/order_details/new', methods=['GET', 'POST'])
def order_details_new():
    if request.method == 'POST':
        item = OrderDetail()
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.add(item)
        db.session.commit()
        flash('注文明細を登録しました', 'success')
        return redirect(url_for('order_details_list'))
    return render_template('order_details/form.html', item=None)

@app.route('/order_details/<int:id>')
def order_details_detail(id):
    item = OrderDetail.query.get_or_404(id)
    return render_template('order_details/detail.html', item=item)

@app.route('/order_details/<int:id>/edit', methods=['GET', 'POST'])
def order_details_edit(id):
    item = OrderDetail.query.get_or_404(id)
    if request.method == 'POST':
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.commit()
        flash('注文明細を更新しました', 'success')
        return redirect(url_for('order_details_detail', id=id))
    return render_template('order_details/form.html', item=item)

@app.route('/order_details/<int:id>/delete', methods=['POST'])
def order_details_delete(id):
    item = OrderDetail.query.get_or_404(id)
    db.session.delete(item)
    db.session.commit()
    flash('注文明細を削除しました', 'success')
    return redirect(url_for('order_details_list'))

# 商品のCRUD
@app.route('/products')
def products_list():
    items = Product.query.all()
    return render_template('products/list.html', items=items)

@app.route('/products/new', methods=['GET', 'POST'])
def products_new():
    if request.method == 'POST':
        item = Product()
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.add(item)
        db.session.commit()
        flash('商品を登録しました', 'success')
        return redirect(url_for('products_list'))
    return render_template('products/form.html', item=None)

@app.route('/products/<int:id>')
def products_detail(id):
    item = Product.query.get_or_404(id)
    return render_template('products/detail.html', item=item)

@app.route('/products/<int:id>/edit', methods=['GET', 'POST'])
def products_edit(id):
    item = Product.query.get_or_404(id)
    if request.method == 'POST':
        for key in request.form:
            if hasattr(item, key):
                setattr(item, key, request.form[key])
        db.session.commit()
        flash('商品を更新しました', 'success')
        return redirect(url_for('products_detail', id=id))
    return render_template('products/form.html', item=item)

@app.route('/products/<int:id>/delete', methods=['POST'])
def products_delete(id):
    item = Product.query.get_or_404(id)
    db.session.delete(item)
    db.session.commit()
    flash('商品を削除しました', 'success')
    return redirect(url_for('products_list'))


if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)
